# Smart Healthcare System: Project Workflow

This document outlines the end-to-end workflows within the Smart Healthcare System, covering the interactions between Patients, Doctors, and the backend platform.

## 1. Onboarding & Authentication
- **Patient Registration**: Patients create an account with personal details (Age, Gender, Blood Group, etc.). 
- **Doctor Onboarding**: Doctors are registered by administrators (or seeded) with their License Number, Hospital, and Department.
- **Login**: Role-based authentication (Admin, Doctor, Patient) using JWT-protected routes.

## 2. Patient Appointment Cycle
1. **Doctor Selection**: Patient views a list of doctors filtered by department.
2. **Availability Check**: The system checks the doctor's weekly schedule and existing bookings for a target date to prevent overbooking.
3. **Booking**: Patient books a specific time slot.
4. **Automatic Monitoring**: A background service (`appointmentMonitor`) runs every 15 minutes to:
    - Cancel appointments if the doctor's schedule changed recently.
    - Cancel same-day appointments that have passed their time slot without being attended.

## 3. Clinical Data & Health Monitoring
- **Self-Submission**: Patients can upload their own medical history or glucose data.
- **Lab Data Automation**: 
    - When a patient enters values (like Fasting Glucose or HbA1c), the backend auto-generates a structured **Lab Report**.
    - If a patient uploads a PDF or image, it is linked to their record for doctor review.
- **Alert System**: The system flags "Critical Values" (e.g., Blood Sugar > 300 mg/dL) on the doctor's dashboard for immediate attention.

## 4. Consultation & Digital Prescription
1.  **Doctor Review**: The doctor views the "Review Queue" (appointments that need attention).
2.  **Consultation**: The doctor writes notes, diagnosis, and medications.
3.  **Issuing Prescription**:
    - The system marks the appointment and health entries as "Completed."
    - A **Digital Prescription** is generated, embedding the:
        - Doctor's handwritten Signature (image)
        - Hospital's official Stamp (image)
        - Unique Prescription ID with verification metadata.
4.  **Auto-Billing**: The moment a prescription is issued, the system generates a standard **Consultation Bill (INR 200)**.
### 4.4 Patient Prescriptions Page
Figure 4.4.1 illustrates the patient prescriptions page in Smart Healthcare. The page opens with a crisp header card that highlights secure access and the ability to download issued prescriptions. Summary pills show the total prescriptions issued, how many are pending download, and how many have already been downloaded. A clean search bar lets the patient filter by doctor or diagnosis. Prescription cards appear in a soft, bright list with the issuing doctor's name and specialty, prescription status, issue date, diagnosis details, and a prominent re-download button. The sidebar remains visible for quick navigation across Dashboard, Book Appointment, Appointment History, Health Data, Medical History, Prescriptions, Billing, and Profile, keeping the layout calm and easy to scan.
### 4.3.1 Use Case Diagram
- A use case diagram for the Smart Healthcare System provides a clear visual representation of the system's functional requirements and shows how different users interact with the platform.
- The main elements of the diagram include actors, use cases, and the relationships between them.
- The primary actors in the system are the Patient, Doctor, and Admin, who interact with the application to perform various activities.
- Use cases are represented as ovals and include functionalities such as user registration, login, profile creation and management, booking appointments, viewing medical records, issuing prescriptions, managing billing, and accessing administrative features.
- Additional use cases include managing appointments, viewing lab reports, processing payments, and verifying prescriptions.
- The lines connecting the actors and use cases represent the interactions and responsibilities of the users.
- Each use case defines a specific function of the system, helping to clearly outline the scope and behavior of the Smart Healthcare System.

## 5. Billing & Payments
- **Payment**: Patients view their bills and pay via **Razorpay**.
- **Reminders**: A `billingMonitor` service sends automated SMS/reminders for bills pending for >24 hours.
- **Pharmacy Verification**:
    - A public portal allows pharmacists to enter a Prescription ID.
    - They can instantly verify the authenticity of the prescription and view medication details before dispensing medicine.

### 5.2 Patient Billing Page
Figure 5.2.8 illustrates the patient billing page in Smart Healthcare. The page opens with a crisp header card that explains the billing dashboard and reassures the patient that payments are processed securely through Razorpay. Below, three bright summary cards show the patient's current totals: total billed amount, paid amount, and pending amount. The billing list panel presents each invoice as a clean card with bill ID, date, total amount, paid amount, pending amount, and payment status. Each card also offers fast actions for downloading the receipt and paying the outstanding balance. The sidebar remains visible for quick navigation across Dashboard, Appointment History, Health Data, Prescriptions, Billing, and Profile, keeping the layout calm, transparent, and easy to use.

### 5.1.1 Implementation Phase
- **Step 1: Healthcare Data Setup**: Admins populate core entities such as departments, doctor specializations, lab facilities, appointment slots, patient segments, and room definitions. Each entity is validated and stored through backend APIs to ensure a normalized dataset and maintain data integrity across relationships.
  - Data setup includes reference tables for shift patterns, service types, and equipment allocations.
  - Validation rules enforce consistency, e.g. lab rooms must support the required lab equipment and department mappings must exist before scheduling.
- **Step 2: Doctor–Service Allocation**: Doctors are mapped to consultation services, departments, and optionally specific patient sections or wards. This allocation becomes a hard constraint during scheduling so that appointments always have valid medical staff assigned.
  - The allocation process tracks doctor workload, preferred shifts, and service specialization.
  - It also captures cross-coverage rules for substitutes and reserve staff.
- **Step 3: Schedule Grid Initialization**: The system constructs a day × period schedule grid based on clinic working hours, shifts, and lab blocks. Existing appointments and locked reservations are loaded and preserved so the scheduler only fills the remaining empty slots.
  - The grid supports variable period lengths and different working days for each department.
  - Locked reservations include pre-booked specialist clinics and emergency blocks that cannot be overridden.
- **Step 4: Lab Allocation (Strict Blocks)**: Lab sessions are scheduled before general consultations because they require dedicated lab rooms and consecutive periods. The scheduler enforces preferred lab blocks, checks slot availability, room availability, and staff availability, and respects fatigue constraints.
  - Preferred allocation order is applied so that higher-priority lab sessions get the best available blocks first.
  - The system avoids assigning lab sessions across non-contiguous periods and ensures room setup time is considered.
- **Step 5: First-Period Consultation Allocation**: High-priority consultations are assigned to the earliest available slots with a priority approach. The scheduler avoids repeating the same doctor or service in the first period on multiple days, enforces staff fatigue rules, and prevents integrated lab and consultation sessions from occurring on the same day for a single patient.
  - This step boosts patient access to critical care and balances doctor workloads early in the day.
  - It also reserves special consultation types for morning slots when patient demand is highest.
- **Step 6: Remaining Consultation Allocation (Scored + Backtracking)**: The remaining consultation hours are filled using a heuristic score that accounts for service priority, pending appointment demand, repetition penalties, and integration restrictions. If the system remains blocked, a backtracking repair mechanism rolls back recent placements and retries with alternate combinations.
  - Scoring penalizes repeated doctor assignments, congested patient sequences, and adjacent high-fatigue slots.
  - Repair logic preserves previously validated placements while exploring alternative slot orderings.
- **Step 7: Exact Solver & Relaxed Passes**: For difficult scheduling cases, a bounded exact solver is used to search within constraint satisfaction limits. If full allocation remains impossible, the system applies controlled relaxed passes while still protecting critical staff fatigue and room availability constraints.
  - Relaxation rules are tiered: first loosen non-critical soft preferences, then allow more flexible room usage, and only finally permit minimally acceptable compromises.
  - The solver tracks which constraints are relaxed so the final report can highlight risk areas.
- **Step 8: Save and Report**: The finalized schedule entries are saved to the database, and the system returns metrics such as filled slots, utilization percentage, and warnings for any unallocated or partially scheduled appointments.
  - The report includes blocked slot counts, staff workload distribution, and any constraint violations that were deferred.
  - Audit logging records the final timetable generation run, including the input data set and the computed schedule quality metrics.

## 6. Technical Architecture Summary
- **Frontend**: React-based SPA with Tailwind CSS.
- **Backend**: Node.js/Express with MongoDB.
- **Background Tasks**: setInterval-based monitors for billing and appointments.
- **Security**: JWT for API auth, OTP for pharmacy verification, and Digital Signatures for PDF integrity.

---

# SYSTEM MODULES

The Smart Healthcare System comprises the following core modules:

1. Authentication & Role-Based Access Control Module
2. User Data Management Module
3. Appointment Management Module
4. Medical Records & Lab Data Module
5. Prescription Management Module
6. Billing & Payment Processing Module
7. Admin & System Management Module
8. Monitoring & Alerts Module
9. Reporting & Export Module

## 1. Authentication & Role-Based Access Control Module

This module handles user authentication and authorization across the entire platform. It manages user registration, login, and session management using JWT (JSON Web Tokens) for secure API access. The module enforces role-based access control (RBAC) with three primary roles: Patient, Doctor, and Admin. Each role has defined permissions and restricted access to specific endpoints and features. It validates credentials, generates secure tokens, stores session information, and verifies token validity on protected routes. The module also manages password security and supports OTP-based verification for sensitive operations like pharmacy prescription verification. Passport.js authentication strategies are configured for flexible identity verification workflows.

## 2. User Data Management Module

This module is responsible for collecting, organizing, and maintaining all user-related information in the system. It manages core entities including Patient Profiles (age, gender, blood group, medical history), Doctor Profiles (license number, hospital, department, specialization), and Admin Accounts. Patient data includes contact information, emergency details, and pre-existing medical conditions. Doctor data includes availability schedules, experience level, and assigned departments. All user information is stored in the MySQL database and retrieved through backend APIs. This module ensures data consistency, handles user profile updates, and maintains comprehensive user directories. It forms the foundational layer for all further processing and role-specific functionalities.

## 3. Appointment Management Module

This module manages the complete lifecycle of patient-doctor appointments. It handles appointment booking, scheduling conflict detection, doctor availability validation, and automatic appointment monitoring. When a patient books an appointment, the system checks doctor schedules and existing bookings to prevent double-booking. The module maintains day-period slot structures and tracks appointment statuses (Scheduled, Completed, Cancelled). A background monitoring service (`appointmentMonitor`) runs periodically to automatically cancel same-day appointments that have passed without being attended and revokes appointments if the doctor's schedule has been modified. The module also supports doctor-wise appointment viewing and provides availability windows for booking. Appointment data drives the clinical workflow and is tightly integrated with prescription generation and billing.

## 4. Medical Records & Lab Data Module

This module manages patient medical history, clinical data, and lab reports. It supports two data collection methods: patient self-submission of medical history or test values, and structured lab report auto-generation when patients enter specific values (Fasting Glucose, HbA1c, etc.). The module automatically analyzes lab values against health thresholds and flags critical values (e.g., Blood Sugar > 300 mg/dL) for doctor review. Lab reports can be linked to appointments and prescription assessments. The module manages medical record storage in the database, provides doctor access for clinical review, and supports multimedia attachments (PDFs, images). It maintains record integrity and ensures proper linking between appointments, lab data, and clinical consultations.

## 5. Prescription Management Module

This module handles the complete prescription lifecycle from issuance to verification. It enables doctors to create and issue digital prescriptions with medication details, dosage, and duration. The module automatically generates structured digital prescriptions with embedded doctor signatures (image), hospital stamps (image), and unique prescription IDs with verification metadata. Prescriptions are marked as "Completed" once issued, and a corresponding consultation bill is auto-generated. The module supports prescription viewing by patients and provides a public verification portal for pharmacists. Pharmacists can verify prescription authenticity by entering the prescription ID, ensuring only valid prescriptions are dispensed. All prescriptions are stored with cryptographic integrity checks and support PDF export functionality.

## 6. Billing & Payment Processing Module

This module manages the complete billing workflow from bill generation to payment processing. It auto-generates consultation fees (INR 200) when prescriptions are issued and supports flexible bill creation through the admin interface. The module integrates with Razorpay for secure payment processing and tracks payment status (Pending, Paid, Failed). Bills are stored with timestamps, doctor references, and amount details. The module calculates billing metrics including total outstanding dues and payment history. A background monitoring service (`billingMonitor`) periodically checks for bills pending longer than 24 hours and sends automated reminders to patients. The module provides billing dashboards, payment history records, and supports bill export in PDF format for administrative purposes.

## 7. Admin & System Management Module

This module provides comprehensive administrative capabilities for system configuration and user management. Admins can create, update, and manage Doctor and Patient accounts, configure system settings, assign doctors to departments, and manage department structures. It supports seeding the database with initial data and exporting system reports. The module includes admin dashboards displaying system metrics, user statistics, appointment summaries, and billing information. Admins have elevated privileges to override certain constraints, manually allocate courses/features, and access comprehensive system logs. Role verification is enforced at middleware level to prevent unauthorized access. The module tracks all administrative actions and maintains audit trails for compliance and troubleshooting.

## 8. Monitoring & Alerts Module

This module provides real-time monitoring and alerting functionality for critical system events. It includes background services that run periodically to monitor appointments, billing status, and medical data. The appointment monitor detects expired or outdated bookings and triggers automatic cancellations. The billing monitor identifies overdue payments and initiates reminder notifications. The module flags critical health values (abnormal lab results, extreme vital signs) and pushes alerts to doctor dashboards for immediate attention. It supports configurable alert thresholds, notification channels (SMS, in-app, email), and alert history tracking. The module ensures no critical events are missed and provides doctors with prioritized action queues based on alert severity.

## 9. Reporting & Export Module

This module generates comprehensive reports and supports data export in multiple formats. It computes key performance indicators including appointment completion rates, consultation statistics, billing metrics, and utilization rates. The module generates patient medical summaries, doctor performance reports, and department-wise analytics. It supports PDF export functionality for prescriptions, bills, lab reports, and appointment records. The module provides customizable report generation with date ranges, filtering by doctor/department/patient, and aggregation options. Reports can be exported for administrative records, compliance documentation, and data analysis. The module also supports printing functionality for physical record maintenance and generates audit reports for system administrators tracking user activities.

---
