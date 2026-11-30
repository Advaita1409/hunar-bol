import pytest

from app.security import auth_limiter


@pytest.fixture(autouse=True)
def _reset_limits():
    auth_limiter.reset()


def signup(client, phone, role="provider", name="Ramesh", pin="123456"):
    r = client.post("/api/auth/register", json={"phone": phone, "pin": pin, "name": name, "role": role})
    assert r.status_code == 201, r.text
    return {"Authorization": f"Bearer {r.json()['token']}"}


def test_register_login_me_logout(client):
    h = signup(client, "9876543210")
    me = client.get("/api/auth/me", headers=h).json()
    assert me["user"]["active_role"] == "provider" and me["profiles"]["provider"] is not None
    assert "pin_hash" not in str(me) and "pin_salt" not in str(me)  # no hashes leak
    assert client.post("/api/auth/register", json={"phone": "9876543210", "pin": "111111"}).status_code == 409
    assert client.post("/api/auth/login", json={"phone": "9876543210", "pin": "000000"}).status_code == 401
    r = client.post("/api/auth/login", json={"phone": "+91 98765 43210", "pin": "123456"})
    assert r.status_code == 200 and r.cookies.get("hb_session")
    assert client.post("/api/auth/logout", headers=h).status_code == 204
    assert client.get("/api/auth/me", headers=h).status_code == 401


def test_invalid_phone_and_pin(client):
    assert client.post("/api/auth/register", json={"phone": "12345", "pin": "123456"}).status_code == 422
    assert client.post("/api/auth/register", json={"phone": "9876543210", "pin": "12ab"}).status_code == 422


def test_lockout_after_wrong_pins(client):
    signup(client, "9000000001")
    for _ in range(5):
        assert client.post("/api/auth/login", json={"phone": "9000000001", "pin": "999999"}).status_code == 401
    assert client.post("/api/auth/login", json={"phone": "9000000001", "pin": "123456"}).status_code == 429


def test_switch_persona_creates_both_profiles(client):
    h = signup(client, "9000000002", role="seeker")
    me = client.post("/api/auth/switch", json={"role": "provider"}, headers=h).json()
    assert me["user"]["active_role"] == "provider"
    assert me["profiles"]["seeker"] is not None and me["profiles"]["provider"] is not None
    me = client.put("/api/auth/profiles/provider", json={"name": "Ramesh", "trade": "Electrician", "areas": "Janakpuri"}, headers=h).json()
    assert me["profiles"]["provider"]["trade"] == "electrician"


def test_guest_data_is_claimed_on_signup(client):
    dev = {"X-Device-Id": "guest-phone-1"}
    client.post("/api/entries", json={"employer": "Sharma ji", "amount": 700}, headers=dev)
    h = signup_with(client, "9000000003", dev)
    rows = client.get("/api/entries", headers=h).json()
    assert len(rows) == 1 and rows[0]["employer"] == "Sharma ji"
    client.cookies.clear()  # as a guest again, the device id no longer owns the rows
    assert client.get("/api/entries", headers=dev).json() == []


def signup_with(client, phone, extra):
    r = client.post("/api/auth/register", json={"phone": phone, "pin": "123456"}, headers=extra)
    return {"Authorization": f"Bearer {r.json()['token']}"}


def test_full_job_flow(client):
    seeker = signup(client, "9111111111", role="seeker", name="Meena")
    worker = signup(client, "9222222222", role="provider", name="Ramesh")
    other = signup(client, "9333333333", role="provider", name="Suresh")
    client.put("/api/auth/profiles/provider", json={"name": "Ramesh", "trade": "electrician", "areas": "Janakpuri", "experience_years": 8}, headers=worker)
    client.put("/api/auth/profiles/provider", json={"name": "Suresh", "trade": "plumber"}, headers=other)

    # The worker's avatar travels with the match so the customer sees who they are choosing.
    aid = "11111111-2222-3333-4444-555555555555"
    client.put(f"/api/avatars/{aid}?active=true", json={"id": aid, "profession": "electrician", "name": "Ramesh"}, headers=worker)

    # Seeker posts by voice: fields come from the transcript.
    r = client.post("/api/jobs", json={"transcript": "Kal subah Janakpuri mein electrician chahiye, paanch sau tak"}, headers=seeker)
    assert r.status_code == 201, r.text
    job = r.json()
    assert job["trade"] == "electrician" and job["area"] == "Janakpuri" and job["budget"] == 500
    assert [m["name"] for m in job["matches"]] == ["Ramesh"]
    assert job["matches"][0]["avatar"]["profession"] == "electrician"
    jid = job["id"]

    # Worker sees it in the feed and gets a notification; the plumber does not.
    feed = client.get("/api/jobs", headers=worker).json()["jobs"]
    assert feed[0]["id"] == jid and "trade" in feed[0]["reasons"]
    assert client.get("/api/jobs", headers=other).json()["jobs"] == []
    assert client.get("/api/notifications", headers=worker).json()["unread"] == 1

    assert client.post(f"/api/jobs/{jid}/responses", json={"status": "interested"}, headers=worker).status_code == 200
    assert any(n["kind"] == "job_applied" for n in client.get("/api/notifications", headers=worker).json()["items"])
    assert any(n["kind"] == "job_response" for n in client.get("/api/notifications", headers=seeker).json()["items"])
    detail = client.get(f"/api/jobs/{jid}", headers=seeker).json()
    assert detail["responses"][0]["name"] == "Ramesh"
    worker_id = detail["responses"][0]["provider_id"]

    # Chat thread between the two.
    assert client.post(f"/api/jobs/{jid}/messages", json={"body": "Kitne baje aaoge?", "provider_id": worker_id}, headers=seeker).status_code == 201
    msgs = client.get(f"/api/jobs/{jid}/messages", headers=worker).json()["messages"]
    assert msgs[0]["body"] == "Kitne baje aaoge?" and msgs[0]["mine"] is False

    # Only the seeker can assign; only the assigned worker can complete.
    assert client.post(f"/api/jobs/{jid}/assign", json={"provider_id": worker_id}, headers=worker).status_code == 403
    assert client.post(f"/api/jobs/{jid}/assign", json={"provider_id": worker_id}, headers=seeker).json()["status"] == "assigned"
    assert client.post(f"/api/jobs/{jid}/complete", headers=other).status_code == 403
    assert client.post(f"/api/jobs/{jid}/complete", headers=worker).json()["status"] == "done"
    closed = client.post(f"/api/jobs/{jid}/rate", json={"rating": 5, "review": "Badhiya"}, headers=seeker).json()
    assert closed["status"] == "closed"

    # Rating and the wage ledger entry land on the worker.
    me = client.get("/api/auth/me", headers=worker).json()
    assert me["profiles"]["provider"]["rating"] == 5.0 and me["profiles"]["provider"]["jobs_done"] == 1
    entries = client.get("/api/entries", headers=worker).json()
    assert entries[0]["amount"] == 500 and entries[0]["employer"] == "Meena"


def test_jobs_need_sign_in_and_privacy(client):
    assert client.get("/api/jobs").status_code == 401
    seeker = signup(client, "9444444444", role="seeker")
    stranger = signup(client, "9555555555", role="provider")
    client.put("/api/auth/profiles/provider", json={"trade": "painter"}, headers=stranger)
    jid = client.post("/api/jobs", json={"trade": "electrician", "area": "Rohini"}, headers=seeker).json()["id"]
    client.post(f"/api/jobs/{jid}/cancel", headers=seeker)
    assert client.get(f"/api/jobs/{jid}", headers=stranger).status_code == 404


def test_ai_understand_asks_clarifying_questions(client):
    r = client.post("/api/ai/understand", json={"text": "plumber chahiye", "lang": "hinglish"}).json()
    assert r["engine"] == "rules" and r["fields"]["trade"] == "plumber" and not r["complete"]
    assert "jagah" in r["question"].lower()
    r = client.post("/api/ai/understand", json={"text": "Rohini mein, aaj", "lang": "hinglish", "context": r["fields"]}).json()
    assert r["complete"] and r["fields"]["area"] == "Rohini" and "post" in r["question"].lower()
    hi = client.post("/api/ai/understand", json={"text": "नल ठीक करना है", "lang": "hi"}).json()
    assert hi["fields"]["trade"] == "plumber" and "जगह" in hi["question"]


def test_ops_endpoints(client):
    assert client.get("/api/ready").json()["schema"] == "0007"
    r = client.get("/api/health")
    assert r.headers["x-content-type-options"] == "nosniff" and r.headers["x-request-id"]
    assert "requests" in client.get("/api/metrics").json()


def test_change_pin_and_admin_only_analytics(client, monkeypatch):
    h = signup(client, "9666666666")
    assert client.post("/api/auth/pin", json={"pin": "000000", "new_pin": "654321"}, headers=h).status_code == 401
    assert client.post("/api/auth/pin", json={"pin": "123456", "new_pin": "654321"}, headers=h).status_code == 204
    assert client.post("/api/auth/login", json={"phone": "9666666666", "pin": "654321"}).status_code == 200
    assert client.get("/api/analytics/summary", headers=h).status_code == 403
    monkeypatch.setenv("ADMIN_PHONES", "9666666666")
    assert client.get("/api/analytics/summary", headers=h).json()["events"]["signup"] == 1


def _closed_job(client):
    seeker = signup(client, "9700000001", role="seeker", name="Meena")
    worker = signup(client, "9700000002", role="provider", name="Ramesh")
    client.put("/api/auth/profiles/provider", json={"name": "Ramesh", "trade": "plumber"}, headers=worker)
    jid = client.post("/api/jobs", json={"trade": "plumber", "area": "Rohini", "budget": 600}, headers=seeker).json()["id"]
    wid = client.get("/api/auth/me", headers=worker).json()["user"]["id"]
    client.post(f"/api/jobs/{jid}/responses", json={"status": "interested"}, headers=worker)
    client.post(f"/api/jobs/{jid}/assign", json={"provider_id": wid}, headers=seeker)
    return seeker, worker, jid, wid


def test_provider_pays_for_job_and_worker_ledger_updates(client):
    seeker, worker, jid, _ = _closed_job(client)
    assert client.post(f"/api/jobs/{jid}/pay", json={"amount": 400}, headers=seeker).status_code == 409  # not done yet
    client.post(f"/api/jobs/{jid}/complete", headers=worker)
    client.post(f"/api/jobs/{jid}/rate", json={"rating": 4}, headers=seeker)
    assert client.post(f"/api/jobs/{jid}/pay", json={"amount": 400}, headers=worker).status_code == 403
    assert client.post(f"/api/jobs/{jid}/pay", json={"amount": 400}, headers=seeker).json()["paid_amount"] == 400
    entry = client.get("/api/entries", headers=worker).json()[0]
    assert entry["amount"] == 600 and entry["paid"] == 400
    assert client.get("/api/payments", headers=worker).json()[0]["amount"] == 400
    assert client.get("/api/summary", headers=worker).json()["due"] == 200


def test_block_hides_jobs_and_stops_messages(client):
    seeker = signup(client, "9700000011", role="seeker", name="Meena")
    worker = signup(client, "9700000012", role="provider", name="Ramesh")
    client.put("/api/auth/profiles/provider", json={"trade": "painter"}, headers=worker)
    sid = client.get("/api/auth/me", headers=seeker).json()["user"]["id"]
    wid = client.get("/api/auth/me", headers=worker).json()["user"]["id"]
    jid = client.post("/api/jobs", json={"trade": "painter", "area": "Saket"}, headers=seeker).json()["id"]
    assert client.post(f"/api/users/{sid}/report", json={"reason": "abuse"}, headers=worker).status_code == 201
    assert client.get("/api/jobs", headers=worker).json()["jobs"] == []
    assert client.post(f"/api/jobs/{jid}/responses", json={"status": "interested"}, headers=worker).status_code == 404
    assert client.get(f"/api/jobs/{jid}", headers=seeker).json()["matches"] == []
    assert client.post(f"/api/jobs/{jid}/messages", json={"body": "hi", "provider_id": wid}, headers=seeker).status_code == 403
    assert client.delete(f"/api/users/{sid}/block", headers=worker).status_code == 204
    assert len(client.get("/api/jobs", headers=worker).json()["jobs"]) == 1


def test_delete_account_removes_personal_data_and_frees_phone(client):
    seeker, worker, jid, wid = _closed_job(client)
    client.post("/api/entries", json={"employer": "Sharma ji", "amount": 700}, headers=worker)
    assert client.post("/api/auth/delete-account", json={"pin": "000000"}, headers=worker).status_code == 401
    assert client.post("/api/auth/delete-account", json={"pin": "123456"}, headers=worker).status_code == 204
    assert client.get("/api/auth/me", headers=worker).status_code == 401
    assert client.post("/api/auth/login", json={"phone": "9700000002", "pin": "123456"}).status_code == 401
    # The job goes back to open for the Job Provider; the number can register again.
    assert client.get(f"/api/jobs/{jid}", headers=seeker).json()["status"] == "open"
    client.cookies.clear()
    assert client.post("/api/auth/register", json={"phone": "9700000002", "pin": "222222"}).status_code == 201


def test_otp_signup_login_and_limits(client):
    r = client.post("/api/auth/otp/request", json={"phone": "9800000001"}).json()
    assert r["sent"] is False and len(r["demo_code"]) == 6  # demo mode: no SMS provider
    assert client.post("/api/auth/otp/request", json={"phone": "9800000001"}).status_code == 429  # resend wait
    assert client.post("/api/auth/otp/verify", json={"phone": "9800000001", "code": "000000" if r["demo_code"] != "000000" else "111111"}).status_code == 401
    v = client.post("/api/auth/otp/verify", json={"phone": "9800000001", "code": r["demo_code"]}).json()
    assert v["status"] == "new_user"
    assert client.post("/api/auth/otp/verify", json={"phone": "9800000001", "code": r["demo_code"]}).status_code == 400  # used
    me = client.post("/api/auth/otp/complete", json={"signup_token": v["signup_token"], "name": "Sita", "role": "seeker"})
    assert me.status_code == 201 and me.json()["user"]["active_role"] == "seeker"
    assert client.post("/api/auth/otp/complete", json={"signup_token": v["signup_token"], "name": "X"}).status_code == 400
    # An OTP-only account can't be entered with a PIN, and a later OTP signs it in.
    client.cookies.clear()
    assert client.post("/api/auth/login", json={"phone": "9800000001", "pin": "123456"}).status_code == 401


def test_otp_logs_existing_account_in_directly(client, monkeypatch):
    import app.routers.otp as otp

    signup(client, "9800000002")
    client.cookies.clear()
    monkeypatch.setattr(otp, "RESEND_S", 0)
    code = client.post("/api/auth/otp/request", json={"phone": "9800000002"}).json()["demo_code"]
    assert client.post("/api/auth/otp/verify", json={"phone": "9800000002", "code": code}).json()["status"] == "signed_in"


def test_twilio_verify_and_demo_off(client, monkeypatch):
    from app.services import sms

    monkeypatch.setenv("ALLOW_DEMO_OTP", "false")
    assert client.post("/api/auth/otp/request", json={"phone": "9800000020"}).status_code == 503
    for k, v in {"SMS_PROVIDER": "twilio_verify", "TWILIO_ACCOUNT_SID": "AC1", "TWILIO_AUTH_TOKEN": "t", "TWILIO_VERIFY_SID": "VA1"}.items():
        monkeypatch.setenv(k, v)
    sent = []
    monkeypatch.setattr(sms, "start", lambda phone, code: sent.append(phone))
    monkeypatch.setattr(sms, "check", lambda phone, code: code == "424242")
    r = client.post("/api/auth/otp/request", json={"phone": "9800000020"}).json()
    assert r["sent"] is True and "demo_code" not in r and sent == ["9800000020"]
    assert client.post("/api/auth/otp/verify", json={"phone": "9800000020", "code": "111111"}).status_code == 401
    assert client.post("/api/auth/otp/verify", json={"phone": "9800000020", "code": "424242"}).json()["status"] == "new_user"


def test_otp_wrong_code_locks_after_five(client):
    code = client.post("/api/auth/otp/request", json={"phone": "9800000003"}).json()["demo_code"]
    wrong = "000000" if code != "000000" else "111111"
    for _ in range(5):
        client.post("/api/auth/otp/verify", json={"phone": "9800000003", "code": wrong})
    assert client.post("/api/auth/otp/verify", json={"phone": "9800000003", "code": code}).status_code == 429


def test_otp_only_account_deletes_with_code(client, monkeypatch):
    import app.routers.otp as otp

    monkeypatch.setattr(otp, "RESEND_S", 0)
    code = client.post("/api/auth/otp/request", json={"phone": "9800000004"}).json()["demo_code"]
    tok = client.post("/api/auth/otp/verify", json={"phone": "9800000004", "code": code}).json()["signup_token"]
    me = client.post("/api/auth/otp/complete", json={"signup_token": tok, "name": "Ravi"}).json()
    assert me["user"]["has_pin"] is False
    assert client.post("/api/auth/delete-account", json={}).status_code == 401
    dcode = client.post("/api/auth/otp/request", json={"phone": "9800000004", "purpose": "delete"}).json()["demo_code"]
    assert client.post("/api/auth/delete-account", json={"code": dcode}).status_code == 204


def test_language_saved_on_account(client):
    h = signup(client, "9800000010")
    assert client.put("/api/auth/language", json={"language": "ta"}, headers=h).json()["user"]["language"] == "ta"
    assert client.put("/api/auth/language", json={"language": "xx"}, headers=h).status_code == 422
    client.cookies.clear()
    me = client.post("/api/auth/login", json={"phone": "9800000010", "pin": "123456"}).json()
    assert me["user"]["language"] == "ta"


def test_username_password_signup_signin_roles(client):
    r = client.post("/api/auth/signup", json={"username": "Meena_K", "password": "secret123", "name": "Meena", "role": "seeker"})
    assert r.status_code == 201 and r.json()["user"]["username"] == "meena_k" and r.json()["user"]["has_password"]
    assert client.post("/api/auth/signup", json={"username": "meena_k", "password": "another1"}).status_code == 409
    assert client.post("/api/auth/signup", json={"username": "x", "password": "secret123"}).status_code == 422
    assert client.post("/api/auth/signup", json={"username": "short_pw", "password": "123"}).status_code == 422
    client.cookies.clear()
    assert client.post("/api/auth/signin", json={"username": "meena_k", "password": "wrong-pass"}).status_code == 401
    me = client.post("/api/auth/signin", json={"username": "MEENA_K", "password": "secret123"}).json()
    h = {"Authorization": f"Bearer {me['token']}"}
    assert client.post("/api/auth/switch", json={"role": "provider"}, headers=h).json()["profiles"]["provider"] is not None
    assert client.post("/api/auth/delete-account", json={"password": "wrong"}, headers=h).status_code == 401
    assert client.post("/api/auth/delete-account", json={"password": "secret123"}, headers=h).status_code == 204


def test_one_account_can_accept_own_job_as_worker(client):
    h = signup(client, "9800000030", role="seeker")
    client.put("/api/auth/profiles/provider", json={"trade": "plumber", "areas": "Janakpuri"}, headers=h)
    jid = client.post("/api/jobs", json={"trade": "plumber", "area": "Janakpuri", "budget": 300}, headers=h).json()["id"]
    assert client.post(f"/api/jobs/{jid}/responses", json={"status": "interested"}, headers=h).status_code == 200
    assert client.get("/api/jobs?mine=true", headers=h).json()["jobs"][0]["responses"] == 1
    kinds = {n["kind"] for n in client.get("/api/notifications", headers=h).json()["items"]}
    assert {"job_response", "job_applied"} <= kinds
