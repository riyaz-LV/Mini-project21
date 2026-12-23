-- Smart Bonafide Certificate System Database Schema
-- Target: MySQL Server 8.x
-- Uses existing database: smart_bonafide (does NOT drop or recreate it)

CREATE DATABASE IF NOT EXISTS smart_bonafide
  CHARACTER SET utf8mb4
  COLLATE utf8mb4_unicode_ci;

USE smart_bonafide;

-- 1. Users table (Students, Class Incharges, Administrators)
CREATE TABLE IF NOT EXISTS users (
  id INT AUTO_INCREMENT PRIMARY KEY,
  name VARCHAR(120) NOT NULL,
  email VARCHAR(160) NOT NULL UNIQUE,
  password_hash VARCHAR(255) NOT NULL,
  role ENUM('student', 'incharge', 'admin') NOT NULL DEFAULT 'student',
  department VARCHAR(120) NOT NULL,
  register_no VARCHAR(24) NULL UNIQUE,
  created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  INDEX idx_users_role (role),
  INDEX idx_users_department (department)
) ENGINE=InnoDB;

-- 2. Student profiles table
CREATE TABLE IF NOT EXISTS student_profiles (
  id INT AUTO_INCREMENT PRIMARY KEY,
  user_id INT NOT NULL UNIQUE,
  register_no VARCHAR(24) NOT NULL UNIQUE,
  full_name VARCHAR(120) NOT NULL,
  department VARCHAR(120) NOT NULL,
  batch_year VARCHAR(16) NOT NULL,
  semester VARCHAR(8) NOT NULL,
  section VARCHAR(8) NOT NULL,
  guardian_name VARCHAR(120) NULL,
  phone VARCHAR(20) NULL,
  created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT fk_profile_user FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE,
  INDEX idx_profiles_department (department)
) ENGINE=InnoDB;

-- 3. Bonafide requests table
CREATE TABLE IF NOT EXISTS bonafide_requests (
  id INT AUTO_INCREMENT PRIMARY KEY,
  request_code VARCHAR(32) NOT NULL UNIQUE,
  student_user_id INT NOT NULL,
  student_name VARCHAR(120) NOT NULL,
  register_no VARCHAR(24) NOT NULL,
  department VARCHAR(120) NOT NULL,
  academic_year VARCHAR(16) NOT NULL,
  purpose VARCHAR(160) NOT NULL,
  purpose_normalized VARCHAR(160) NOT NULL,
  letter_details TEXT NOT NULL,
  status ENUM('Pending Incharge', 'Pending Admin', 'Issued', 'Rejected') NOT NULL DEFAULT 'Pending Incharge',
  incharge_remarks TEXT NULL,
  admin_remarks TEXT NULL,
  incharge_reviewed_by VARCHAR(120) NULL,
  incharge_reviewed_at DATETIME NULL,
  admin_reviewed_by VARCHAR(120) NULL,
  admin_reviewed_at DATETIME NULL,
  error_flags JSON NULL,
  created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  CONSTRAINT fk_request_student FOREIGN KEY (student_user_id) REFERENCES users(id) ON DELETE CASCADE,
  INDEX idx_requests_status (status),
  INDEX idx_requests_dept_status (department, status),
  INDEX idx_requests_dup_lookup (register_no, purpose_normalized, academic_year)
) ENGINE=InnoDB;

-- 4. Issued certificates table (enforces duplicate prevention at database level)
CREATE TABLE IF NOT EXISTS certificates (
  id INT AUTO_INCREMENT PRIMARY KEY,
  certificate_no VARCHAR(40) NOT NULL UNIQUE,
  request_id INT NOT NULL UNIQUE,
  student_user_id INT NOT NULL,
  student_name VARCHAR(120) NOT NULL,
  register_no VARCHAR(24) NOT NULL,
  department VARCHAR(120) NOT NULL,
  academic_year VARCHAR(16) NOT NULL,
  purpose VARCHAR(160) NOT NULL,
  purpose_normalized VARCHAR(160) NOT NULL,
  issue_date DATE NOT NULL,
  issued_by VARCHAR(120) NOT NULL,
  status ENUM('Active', 'Revoked') NOT NULL DEFAULT 'Active',
  created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT fk_cert_request FOREIGN KEY (request_id) REFERENCES bonafide_requests(id) ON DELETE RESTRICT,
  CONSTRAINT fk_cert_student FOREIGN KEY (student_user_id) REFERENCES users(id) ON DELETE RESTRICT,
  -- Database-level uniqueness rule preventing duplicate certificates for same student, purpose, and academic year
  UNIQUE KEY uq_active_certificate (register_no, purpose_normalized, academic_year),
  INDEX idx_certs_student (student_user_id),
  INDEX idx_certs_department (department)
) ENGINE=InnoDB;

-- 5. Audit logs table
CREATE TABLE IF NOT EXISTS audit_logs (
  id INT AUTO_INCREMENT PRIMARY KEY,
  user_id INT NULL,
  user_name VARCHAR(120) NOT NULL,
  user_role ENUM('student', 'incharge', 'admin', 'system') NOT NULL,
  action VARCHAR(80) NOT NULL,
  target_type VARCHAR(60) NOT NULL,
  target_id VARCHAR(64) NOT NULL,
  details TEXT NOT NULL,
  created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT fk_audit_user FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE SET NULL,
  INDEX idx_audit_action (action),
  INDEX idx_audit_created (created_at)
) ENGINE=InnoDB;
