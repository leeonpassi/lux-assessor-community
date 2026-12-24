# Deployment safeguards

Use an isolated development instance and approved identities. Validate instance, scope, capabilities and target route before installation. Do not broaden source ACLs to make an assessment complete.

The native app creates a private snapshot table, record ACLs, an hourly job and two authenticated GET resources. Review the scheduler execution identity and the sharing of navigation identifiers with internal sp_admin users. The job reads source metadata through GlideRecordSecure and writes references and health markers into the app cache. It does not change the source portal. Restrict direct cache access to administrators. Table API access is disabled.

The health service filters portals to the caller. The navigation service checks the portal and destination visibility, then returns references from the most recent usable snapshot. Changes can take an interval to appear. Deleted portal cache rows are not purged automatically. Decide retention and clean-up procedures before production use.

Test an authorized user, a user without the role, a restricted portal and direct cache denial. Stop the scheduled execution and disable the resources if necessary. Use the installation rollback context after reviewing subsequent changes.

Keep credentials, customer names, instance IDs, screenshots, generated reports and private code out of issues and commits. Report security concerns privately to the repository owner.
