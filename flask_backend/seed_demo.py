import os
from getpass import getpass
from werkzeug.security import generate_password_hash
from database import get_connection


def main():
    print("Smart Bonafide - Local Demo Account Setup")
    print("Press Enter to skip a password and enter securely when prompted.\n")

    student_pw = os.getenv("DEMO_STUDENT_PASSWORD") or getpass("Enter password for student@college.edu: ")
    incharge_pw = os.getenv("DEMO_INCHARGE_PASSWORD") or getpass("Enter password for incharge@college.edu: ")
    admin_pw = os.getenv("DEMO_ADMIN_PASSWORD") or getpass("Enter password for admin@college.edu: ")

    conn = get_connection()
    try:
        cursor = conn.cursor()
        accounts = [
            ("Arun Kumar S", "student@college.edu", generate_password_hash(student_pw), "student", "Computer Science and Engineering", "22CSE045"),
            ("Dr. Kavitha Raman", "incharge@college.edu", generate_password_hash(incharge_pw), "incharge", "Computer Science and Engineering", None),
            ("Mr. Subramanian V", "admin@college.edu", generate_password_hash(admin_pw), "admin", "Office of the Principal", None),
        ]
        for name, email, pw_hash, role, dept, reg_no in accounts:
            cursor.execute(
                """
                INSERT IGNORE INTO users (name, email, password_hash, role, department, register_no)
                VALUES (%s, %s, %s, %s, %s, %s)
                """,
                (name, email, pw_hash, role, dept, reg_no),
            )
        cursor.execute("SELECT id FROM users WHERE email = %s", ("student@college.edu",))
        row = cursor.fetchone()
        if row:
            cursor.execute(
                """
                INSERT IGNORE INTO student_profiles
                  (user_id, register_no, full_name, department, batch_year, semester, section, guardian_name, phone)
                VALUES (%s, '22CSE045', 'Arun Kumar S', 'Computer Science and Engineering', '2022-2026', 'VII', 'A', 'Suresh Kumar M', '9840123456')
                """,
                (row[0],),
            )
        conn.commit()
        print("\nDemo accounts created successfully in smart_bonafide.")
    finally:
        conn.close()


if __name__ == "__main__":
    main()
