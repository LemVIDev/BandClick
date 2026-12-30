# Community setup

Apply library.sql only on an empty database. Verify grants and test on staging first.

## Username accounts

The client maps a lowercase username to a non-deliverable identifier ending in `@users.bandclick.invalid`. Supabase Auth manages passwords and sessions. Users supply no email. Display names remain editable and do not prove identity. There is no email recovery.

Requires password signup, anonymous users and automatic confirmation for the internal identifiers. Test acceptance of the reserved domain, guest conversion with unchanged user ID, duplicate names, sign-out and sign-in on a second device. Do not disable email verification on a shared project with real email accounts. If project settings cannot support these identifiers safely, keep signup off until a dedicated auth configuration is available. Keep rate limits enabled.
