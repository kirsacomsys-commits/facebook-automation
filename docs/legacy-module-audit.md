# AIPECT Institutional Command Center — Legacy Module Audit

Audit source: `command-center.html` on `main` (558,768 characters), inspected 2026-12-12.
Migration target: Vite + TypeScript + Three.js + Firebase Authentication + Cloud Firestore.

## Confirmed legacy workspaces

| Area | Existing workspace / capability | Migration priority |
|---|---|---:|
| Command | Overview, notifications, command search | P0 |
| Admissions | Applicant directory, applicant profile, application history, follow-ups, interviews, evaluations, decisions, enrollment, documents, CSV export | P0 |
| Academic | Courses, academic management, exams & assessment, credentials | P1 |
| Institutional structure | Campus management, partner network, institutional setup, department head dashboard | P0 |
| Student operations | Student attendance, universal student identity | P1 |
| Finance & services | Finance & fees, library & books, transport management, events & activities | P1 |
| Governance | Complaints & support, quality assurance & compliance, risk management, policies & documents, agreements & MoUs | P2 |
| Resources | Assets & equipment, procurement & inventory | P2 |
| Workforce | HR & staff, staff task workspace, reviewer task queue | P1 |
| External outcomes | Employer & industry relations, career & recruitment, freelancing & digital work, entrepreneurship & incubation | P2 |
| Intelligence & technology | Research & innovation, digital platform & AI systems, industry research & intelligence, curriculum review & programme quality, assessment & certification QA, credential operations & verification, insights & exports | P2 |

## Legacy code evidence

The legacy source contains dedicated module render/save/form functions for admissions, HR, academic/courses, assessment, credentials, campus/institution setup, attendance, finance, library, transport, events, support tickets, assets, procurement, QA, risk, policies/documents, agreements, employer relations, careers, freelancing, incubation, research, digital platform, industry intelligence, curriculum review, certification QA, credential verification and universal student identity.

The source also contains department-head task assignment, staff task workspace, reviewer task queue, applicant onboarding, interviews, evaluation, decisions, enrollment, document review and printing/export flows.

## Data and security observations

- The legacy implementation stores some HR and employer-relations records in browser local storage. This is not an acceptable multi-user source of truth for the migrated institutional system.
- The migration must not import legacy local-storage records into a shared database without reviewing ownership, tenant boundaries, personal-data fields and retention rules.
- New records must be scoped to an organization and, where applicable, campus. Partner Network remains separate from Campus Management.
- Campus records own campus domains, tracks and campus operating settings. Partner records represent strategic partners, education partners, vendors and related external organizations.
- Firebase client role checks are for presentation only. Firestore Security Rules remain the enforcement layer.
- Current Firestore rules intentionally deny writes. Do not enable broad writes until collection schemas, field allowlists, role permissions, campus scope and audit requirements are specified and tested.
- No legacy feature should be represented as migrated merely because a navigation item or placeholder screen exists.

## Migration sequence

1. Secure foundation: Firebase config, Auth session, App Check setup, Firestore rule tests, dependency audit.
2. Institutional structure: organization profile, Campus Management and Partner Network as distinct workspaces.
3. Admissions: migrate applicant directory and complete applicant lifecycle, preserving history, notes, documents and approvals.
4. People and academic operations: HR, departments, courses, attendance, exams and credentials.
5. Services and finance: finance, library, transport and events.
6. Governance and resources: support, assets, procurement, QA, risk, policies and agreements.
7. Outcomes and intelligence: employer relations, careers, freelancing, incubation, research, digital systems, intelligence and reporting.

## Current migration status

- [x] Legacy source inspected and module inventory recorded.
- [x] Firebase Web App configuration connected in the client bootstrap.
- [x] TypeScript build passes in GitHub Actions.
- [ ] App Check reCAPTCHA v3 site key registered and enforcement verified.
- [ ] Firebase Authentication provider enabled and test accounts provisioned.
- [ ] Firestore collection schema and rules tests completed.
- [ ] Campus Management migrated.
- [ ] Partner Network migrated.
- [ ] Admissions lifecycle migrated.
- [ ] Remaining legacy workspaces migrated and regression-tested.

This audit is a migration inventory, not a claim that the listed legacy workflows are already implemented in the new application.
