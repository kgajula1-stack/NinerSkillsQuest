# Sprint 3 Security Analysis – Francis

## McCumber's Cube

### 1. Confidentiality

**Security concern:** The application currently uses a shared demo student profile rather than individual student accounts.

**Recommended solution:** Implement user authentication and access controls so students can only access their own information.

### 2. Integrity

**Security concern:** Incorrect or invalid course, skill, and experience information could affect the accuracy of student progress records.

**Recommended solution:** Implement server-side input validation and authorization checks to protect database records.

### 3. Availability

**Security concern:** The application depends on the backend API and PostgreSQL database. During local testing, the frontend could not retrieve data because the API connection was unavailable.

**Recommended solution:** Implement service health checks, database backups, and informative error messages.

## Information States

- **Storage:** Protect student information stored in the PostgreSQL database.
- **Transmission:** Use HTTPS to secure communication in a production environment.
- **Processing:** Validate user information before processing and saving it.

## Security Safeguards

- **Technology:** Authentication, encryption, authorization, and input validation.
- **Policies:** Establish rules for data access and acceptable use.
- **Education:** Educate users about protecting sensitive information.

## Conclusion

NinerSkillsQuest is currently designed as a local demonstration using sample data. Before deploying the application to real students, additional security controls and individual account management would be necessary.