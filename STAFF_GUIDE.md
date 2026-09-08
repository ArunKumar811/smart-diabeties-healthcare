Smart Healthcare System - Staff Guide

Purpose
This guide explains every page, why it exists, and how patients enter health data and receive prescriptions.

Navigation Basics
Roles determine visible pages. Admin, Doctor, and Patient each have their own dashboards and tools.
All internal pages use the main layout with top Navbar and Sidebar.

Patient Workflow Summary
1. Patient registers and logs in.
2. Patient books an appointment or submits health data.
3. Doctor completes appointments and/or health data.
4. Doctor issues a prescription.
5. Patient downloads the prescription from the Prescriptions page.

How Patients Enter Health Data
There are two patient entry paths:
1. Health Data Entry page (recommended for glucose monitoring).
2. Medical History page (quick add monitoring entry).

What “Fasting” Means
Fasting Plasma Glucose should be measured after 8 to 12 hours of no food or drinks other than water.
Postprandial Glucose should be measured about 2 hours after a meal.
Random Blood Glucose can be taken at any time.
HbA1c reflects average blood sugar over the past 2 to 3 months.
OGTT is a glucose tolerance test, taken after a specific drink; use if instructed by a doctor.

How Patients Get a Prescription
After the doctor completes the case and issues a prescription, the patient sees it in:
Patient Prescriptions page, and also within Medical History under the Prescriptions tab.
The record status shows Completed after prescription issuance.

Admin Pages
AdminDashboard.jsx
Overview of counts and recent activity. Used for daily operations and quick checks.

DoctorManagement.jsx
Manage doctors, their profiles, and onboarding. Used by admin staff.

DoctorSchedule.jsx (Admin)
View or manage doctor weekly schedules. Used to plan capacity.

PatientManagement.jsx
Manage patient profiles and access. Used for support and corrections.

AppointmentManagement.jsx
Admin controls appointment status and oversight. Used to resolve scheduling issues.

AdminManagement.jsx
Manage admin accounts and permissions.

UserManagement.jsx
Manage all user accounts (admin, doctor, patient).

BillingManagement.jsx
Billing overview and status updates. Used by finance staff.

Reports.jsx
Operational and financial summaries.

AdminAlerts.jsx
System or operational alerts to notify admins of critical events.

AdminSettings.jsx
Admin-level configuration options.

DepartmentManagement.jsx
Manage hospital departments and classification.

LabTestMonitoring.jsx
Track lab tests that require attention.

PrescriptionRecords.jsx
Admin view of prescriptions and their statuses.

Doctor Pages
DoctorDashboard.jsx
Doctor overview of appointments, reviews, and summary stats.

DoctorAppointments.jsx
Main appointment list. Includes review actions, patient details, and quick links.

DoctorReviewQueue.jsx
Filtered view of appointments needing review (pending).

DoctorSchedule.jsx
Doctor view of their schedule by day.

DoctorPrescription.jsx
Create prescriptions and review recent prescriptions. Main prescribing workspace.

PrescriptionManagement.jsx
Prescription actions tied to a specific appointment.

PatientMedicalRecord.jsx
Doctor view of patient medical records and history.

ConsultationNotes.jsx
Notes during consultation, referenced by appointment ID.

DoctorNotifications.jsx
Doctor alerts and notifications.

LabTestReview.jsx
Doctor review of patient lab tests.

DoctorProfile.jsx
Doctor profile and settings.

DoctorLogin.jsx
Doctor authentication entry.

Patient Pages
PatientDashboard.jsx
Patient overview of upcoming appointments, stats, and quick actions.

BookAppointment.jsx
Book an appointment and select a time slot from the rolling weekly schedule.

AppointmentHistory.jsx
View past and upcoming appointment history.

MedicalHistory.jsx
View medical records and prescriptions. Includes quick monitoring entry form.

HealthDataEntry.jsx
Structured glucose monitoring entry page with optional image upload.

PatientPrescriptions.jsx
Download and track prescriptions.

PatientBilling.jsx
View bills and payment status.

PatientProfile.jsx
Patient profile details.

PatientRegister.jsx
Patient account creation.

PatientLogin.jsx
Patient authentication entry.

Public Pages
Home.jsx
Landing page for the system.

Login and Register (components/Auth)
Generic auth pages used for certain flows.
