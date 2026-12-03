CREATE DATABASE IF NOT EXISTS website_monitor
  CHARACTER SET utf8mb4
  COLLATE utf8mb4_unicode_ci;

USE website_monitor;

-- 1. Monitored websites
CREATE TABLE IF NOT EXISTS websites (
  id BIGINT UNSIGNED NOT NULL AUTO_INCREMENT,
  name VARCHAR(150) NOT NULL,
  url VARCHAR(750) NOT NULL,
  check_interval_seconds INT UNSIGNED NOT NULL DEFAULT 60,
  is_active BOOLEAN NOT NULL DEFAULT TRUE,
  created_at DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
  updated_at DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3) ON UPDATE CURRENT_TIMESTAMP(3),
  PRIMARY KEY (id),
  UNIQUE KEY uq_websites_url (url),
  INDEX idx_websites_is_active (is_active),
  CONSTRAINT chk_websites_interval CHECK (check_interval_seconds > 0)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- 2. Historical monitoring check records (append-only)
CREATE TABLE IF NOT EXISTS monitoring_checks (
  id BIGINT UNSIGNED NOT NULL AUTO_INCREMENT,
  website_id BIGINT UNSIGNED NOT NULL,
  status ENUM('UP', 'SLOW', 'DOWN') NOT NULL,
  status_code SMALLINT UNSIGNED NULL,
  response_time_ms INT UNSIGNED NULL,
  error_type VARCHAR(100) NULL,
  error_message TEXT NULL,
  checked_at DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
  PRIMARY KEY (id),
  INDEX idx_checks_website_checked_at (website_id, checked_at DESC),
  INDEX idx_checks_checked_at (checked_at),
  INDEX idx_checks_website_status (website_id, status),
  CONSTRAINT fk_checks_website
    FOREIGN KEY (website_id) REFERENCES websites (id)
    ON DELETE CASCADE
    ON UPDATE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- 3. Confirmed outages / incidents
CREATE TABLE IF NOT EXISTS incidents (
  id BIGINT UNSIGNED NOT NULL AUTO_INCREMENT,
  website_id BIGINT UNSIGNED NOT NULL,
  started_at DATETIME(3) NOT NULL,
  resolved_at DATETIME(3) NULL,
  status ENUM('OPEN', 'RESOLVED') NOT NULL DEFAULT 'OPEN',
  created_at DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
  PRIMARY KEY (id),
  INDEX idx_incidents_website_status (website_id, status),
  INDEX idx_incidents_started_at (started_at DESC),
  CONSTRAINT fk_incidents_website
    FOREIGN KEY (website_id) REFERENCES websites (id)
    ON DELETE CASCADE
    ON UPDATE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- 4. AI diagnoses tied to incident and check evidence
CREATE TABLE IF NOT EXISTS ai_diagnoses (
  id BIGINT UNSIGNED NOT NULL AUTO_INCREMENT,
  incident_id BIGINT UNSIGNED NOT NULL,
  check_id BIGINT UNSIGNED NULL,
  explanation TEXT NOT NULL,
  probable_cause TEXT NOT NULL,
  suggested_actions TEXT NOT NULL,
  created_at DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
  PRIMARY KEY (id),
  INDEX idx_diagnoses_incident_id (incident_id),
  INDEX idx_diagnoses_check_id (check_id),
  CONSTRAINT fk_diagnoses_incident
    FOREIGN KEY (incident_id) REFERENCES incidents (id)
    ON DELETE CASCADE
    ON UPDATE CASCADE,
  CONSTRAINT fk_diagnoses_check
    FOREIGN KEY (check_id) REFERENCES monitoring_checks (id)
    ON DELETE SET NULL
    ON UPDATE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;