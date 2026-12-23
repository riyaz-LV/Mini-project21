import json
import os
import re
import secrets
from datetime import date, datetime
from functools import wraps

import mysql.connector
from flask import Flask, jsonify, request, session
from werkzeug.security import check_password_hash, generate_password_hash

from config import Config
from database import get_connection, test_connection

app = Flask(__name__)
app.config.from_object(Config)


def normalize_purpose(purpose: str) -> str:
    return re.sub(r"\s+", " ", (purpose or "").strip().lower())


def normalize_reg_no(reg_no: str) -> str:
    return re.sub(r"\s+", "", (reg_no or "").strip().upper())


def get_csrf_token() -> str:
    if "csrf_token" not in session:
        session["csrf_token"] = secrets.token_hex(24)
    return session["csrf_token"]


def require_csrf(fn):
    @wraps(fn)
    def wrapper(*args, **kwargs):
        if request.method in ("POST", "PUT", "PATCH", "DELETE"):
            token = request.headers.get("X-CSRF-Token", "")
            if not token or not secrets.compare_digest(token, session.get("csrf_token", "")):
                return jsonify({"error": "Invalid or missing CSRF token."}), 403
        return fn(*args, **kwargs)
    return wrapper


def require_roles(*roles):
    def decorator(fn):
        @wraps(fn)
        def wrapper(*args, **kwargs):
            user = session.get("user")
            if not user:
                return jsonify({"error": "Authentication required."}), 401
            if user.get("role") not in roles:
                return jsonify({"error": "Access denied for your role."}), 403
            return fn(*args, **kwargs)
        return wrapper
    return decorator


def log_audit(cursor, user, action, target_type, target_id, details):
    cursor.execute(
        """
        INSERT INTO audit_logs (user_id, user_name, user_role, action, target_type, target_id, details)
        VALUES (%s, %s, %s, %s, %s, %s, %s)
        """,
        (
            user.get("id") if user else None,
            user.get("name", "System") if user else "System",
            user.get("role", "system") if user else "system",
            action,
            target_type,
            str(target_id),
            details,
        ),
    )


def validate_application_data(cursor, payload, profile=None):
    errors = []
    warnings = []

    name = (payload.get("student_name") or "").strip()
    reg_no = normalize_reg_no(payload.get("register_no") or "")
    department = (payload.get("department") or "").strip()
    academic_year = (payload.get("academic_year") or "").strip()
    purpose = (payload.get("purpose") or "").strip()
    purpose_norm = normalize_purpose(purpose)
    letter_details = (payload.get("letter_details") or "").strip()

    if len(name) < 3 or not re.match(r"^[A-Za-z][A-Za-z\s.'-]{1,80}$", name):
        errors.append("Enter a valid student full name (letters and spaces only).")

    if not re.match(r"^[A-Z0-9]{6,16}$", reg_no):
        errors.append("Register number must be 6 to 16 alphanumeric characters (e.g., 22CSE045).")

    if profile and normalize_reg_no(profile["register_no"]) != reg_no:
        errors.append(f"Register number does not match your profile ({profile['register_no']}).")

    if len(department) < 3:
        errors.append("Department is required.")

    match = re.match(r"^(\d{4})-(\d{4})$", academic_year)
    if not match or int(match.group(2)) != int(match.group(1)) + 1:
        errors.append("Academic year must use consecutive years in YYYY-YYYY format (e.g., 2026-2027).")

    if len(purpose) < 4 or purpose_norm in ("other", "cert", "certificate", "bonafide", "na", "none"):
        errors.append("Provide a clear, complete certificate purpose.")

    if len(letter_details) < 20:
        errors.append("Letter details must be at least 20 characters explaining where the certificate will be submitted.")

    if ("loan" in purpose_norm or "bank" in purpose_norm) and not re.search(
        r"bank|branch|sbi|hdfc|icici|canara|axis|indian|manager", letter_details, re.I
    ):
        warnings.append("Consider mentioning the bank and branch name in letter details.")

    # Check existing issued certificate
    cursor.execute(
        """
        SELECT certificate_no, issue_date FROM certificates
        WHERE status = 'Active' AND register_no = %s AND purpose_normalized = %s AND academic_year = %s
        LIMIT 1
        """,
        (reg_no, purpose_norm, academic_year),
    )
    existing_cert = cursor.fetchone()
    if existing_cert:
        errors.append("Certificate already issued for this purpose and academic year.")

    # Check active pending request
    cursor.execute(
        """
        SELECT request_code, status FROM bonafide_requests
        WHERE status IN ('Pending Incharge', 'Pending Admin')
          AND register_no = %s AND purpose_normalized = %s AND academic_year = %s
        LIMIT 1
        """,
        (reg_no, purpose_norm, academic_year),
    )
    active_req = cursor.fetchone()
    if active_req:
        errors.append(
            f"An active request ({active_req['request_code']}) is already {active_req['status']}."
        )

    return errors, warnings, existing_cert


@app.route("/api/health", methods=["GET"])
def health():
    ok, msg = test_connection()
    return jsonify({"ok": ok, "message": msg}), (200 if ok else 500)


@app.route("/api/auth/login", methods=["POST"])
def login():
    data = request.get_json(silent=True) or {}
    email = (data.get("email") or "").strip().lower()
    password = data.get("password") or ""

    if not email or not password:
        return jsonify({"error": "Email and password are required."}), 400

    conn = get_connection()
    try:
        cursor = conn.cursor(dictionary=True)
        cursor.execute("SELECT * FROM users WHERE email = %s LIMIT 1", (email,))
        user = cursor.fetchone()
        if not user or not check_password_hash(user["password_hash"], password):
            return jsonify({"error": "Invalid email or password."}), 401

        safe_user = {
            "id": user["id"],
            "name": user["name"],
            "email": user["email"],
            "role": user["role"],
            "department": user["department"],
            "register_no": user["register_no"],
        }
        session["user"] = safe_user
        csrf = get_csrf_token()
        log_audit(cursor, safe_user, "USER_LOGIN", "user", user["id"], "User logged in.")
        conn.commit()
        return jsonify({"user": safe_user, "csrfToken": csrf})
    finally:
        conn.close()


@app.route("/api/auth/logout", methods=["POST"])
@require_csrf
def logout():
    session.clear()
    return jsonify({"ok": True})


@app.route("/api/requests", methods=["POST"])
@require_roles("student")
@require_csrf
def submit_request():
    user = session["user"]
    data = request.get_json(silent=True) or {}
    conn = get_connection()
    try:
        cursor = conn.cursor(dictionary=True)
        cursor.execute("SELECT * FROM student_profiles WHERE user_id = %s LIMIT 1", (user["id"],))
        profile = cursor.fetchone()

        errors, warnings, existing_cert = validate_application_data(cursor, data, profile)
        if errors:
            return jsonify({"error": errors[0], "errors": errors, "warnings": warnings, "existing_certificate": existing_cert}), (
                409 if existing_cert else 400
            )

        reg_no = normalize_reg_no(data["register_no"])
        purpose = data["purpose"].strip()
        req_code = f"REQ-{datetime.now().year}-{secrets.token_hex(3).upper()}"

        cursor.execute(
            """
            INSERT INTO bonafide_requests
              (request_code, student_user_id, student_name, register_no, department, academic_year,
               purpose, purpose_normalized, letter_details, status, error_flags)
            VALUES (%s, %s, %s, %s, %s, %s, %s, %s, %s, 'Pending Incharge', %s)
            """,
            (
                req_code,
                user["id"],
                data["student_name"].strip(),
                reg_no,
                data["department"].strip(),
                data["academic_year"].strip(),
                purpose,
                normalize_purpose(purpose),
                data["letter_details"].strip(),
                json.dumps(warnings),
            ),
        )
        log_audit(cursor, user, "APPLICATION_SUBMITTED", "bonafide_request", req_code, f"Submitted for {purpose}.")
        conn.commit()
        return jsonify({"request_code": req_code, "status": "Pending Incharge", "warnings": warnings}), 201
    finally:
        conn.close()


@app.route("/api/requests/<int:req_id>/incharge-decision", methods=["POST"])
@require_roles("incharge")
@require_csrf
def incharge_decision(req_id: int):
    user = session["user"]
    data = request.get_json(silent=True) or {}
    decision = data.get("decision")
    remarks = (data.get("remarks") or "").strip()

    if decision not in ("approve", "reject"):
        return jsonify({"error": "Decision must be approve or reject."}), 400
    if decision == "reject" and len(remarks) < 5:
        return jsonify({"error": "Remarks are required when rejecting an application."}), 400

    conn = get_connection()
    try:
        cursor = conn.cursor(dictionary=True)
        cursor.execute("SELECT * FROM bonafide_requests WHERE id = %s LIMIT 1", (req_id,))
        row = cursor.fetchone()
        if not row:
            return jsonify({"error": "Application not found."}), 404
        if row["department"].lower() != user["department"].lower():
            return jsonify({"error": "Not authorized for this department."}), 403
        if row["status"] != "Pending Incharge":
            return jsonify({"error": f"Cannot review request in status {row['status']}."}), 400

        next_status = "Pending Admin" if decision == "approve" else "Rejected"
        cursor.execute(
            """
            UPDATE bonafide_requests
            SET status = %s, incharge_remarks = %s, incharge_reviewed_by = %s, incharge_reviewed_at = NOW()
            WHERE id = %s
            """,
            (next_status, remarks or "Verified and forwarded to Admin.", user["name"], req_id),
        )
        log_audit(cursor, user, f"INCHARGE_{decision.upper()}D", "bonafide_request", row["request_code"], remarks or next_status)
        conn.commit()
        return jsonify({"status": next_status})
    finally:
        conn.close()


@app.route("/api/requests/<int:req_id>/admin-decision", methods=["POST"])
@require_roles("admin")
@require_csrf
def admin_decision(req_id: int):
    user = session["user"]
    data = request.get_json(silent=True) or {}
    decision = data.get("decision")
    remarks = (data.get("remarks") or "").strip()

    if decision not in ("approve", "reject"):
        return jsonify({"error": "Decision must be approve or reject."}), 400
    if decision == "reject" and len(remarks) < 5:
        return jsonify({"error": "Remarks are required when rejecting an application."}), 400

    conn = get_connection()
    try:
        cursor = conn.cursor(dictionary=True)
        cursor.execute("SELECT * FROM bonafide_requests WHERE id = %s LIMIT 1", (req_id,))
        row = cursor.fetchone()
        if not row:
            return jsonify({"error": "Application not found."}), 404
        if row["status"] != "Pending Admin":
            return jsonify({"error": "Application must be Pending Admin."}), 400

        if decision == "reject":
            cursor.execute(
                """
                UPDATE bonafide_requests
                SET status = 'Rejected', admin_remarks = %s, admin_reviewed_by = %s, admin_reviewed_at = NOW()
                WHERE id = %s
                """,
                (remarks, user["name"], req_id),
            )
            log_audit(cursor, user, "ADMIN_REJECTED", "bonafide_request", row["request_code"], remarks)
            conn.commit()
            return jsonify({"status": "Rejected"})

        cert_no = f"SB-{date.today().year}-{req_id:04d}"
        try:
            cursor.execute(
                """
                INSERT INTO certificates
                  (certificate_no, request_id, student_user_id, student_name, register_no,
                   department, academic_year, purpose, purpose_normalized, issue_date, issued_by, status)
                VALUES (%s, %s, %s, %s, %s, %s, %s, %s, %s, CURDATE(), %s, 'Active')
                """,
                (
                    cert_no,
                    row["id"],
                    row["student_user_id"],
                    row["student_name"],
                    row["register_no"],
                    row["department"],
                    row["academic_year"],
                    row["purpose"],
                    row["purpose_normalized"],
                    user["name"],
                ),
            )
        except mysql.connector.IntegrityError:
            conn.rollback()
            return jsonify({"error": "Certificate already issued for this purpose and academic year."}), 409

        cursor.execute(
            """
            UPDATE bonafide_requests
            SET status = 'Issued', admin_remarks = %s, admin_reviewed_by = %s, admin_reviewed_at = NOW()
            WHERE id = %s
            """,
            (remarks or "Approved and issued official certificate.", user["name"], req_id),
        )
        log_audit(cursor, user, "CERTIFICATE_ISSUED", "certificate", cert_no, f"Issued for {row['register_no']}.")
        conn.commit()
        return jsonify({"status": "Issued", "certificate_no": cert_no}), 201
    finally:
        conn.close()


if __name__ == "__main__":
    app.run(debug=False, host="127.0.0.1", port=5000)
