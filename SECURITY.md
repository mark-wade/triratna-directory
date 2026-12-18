# Security policy

The Triratna Directory holds personal information about members of the Triratna Buddhist Order, including names, photos, contact details and where people live. Membership of the Order is itself sensitive, as it reveals religious belief. Please help us keep this information safe by reporting any security problem privately.

## Supported versions

Only the live site at [triratna.directory](https://triratna.directory) (including when it is added to a home screen), the iOS app that signs in through it, and the latest code on the `main` branch are supported. Older versions are not maintained, so please check that a problem still exists on `main` before reporting it.

## Reporting a vulnerability

**Please don't report security problems in public issues, pull requests, discussions or anywhere else in public.**

Report them privately through GitHub instead:

1. Go to the [Security tab](https://github.com/mark-wade/triratna-directory/security) of this repository.
2. Select **Report a vulnerability**.
3. Fill in the form.

Only the maintainers can see the report, and you can discuss it with them in private there.

If the **Report a vulnerability** button isn't there, open an issue titled "Request for private security contact" and write nothing else in it. The maintainer will reply in the issue with a private way to contact them, then close it.

### What to include

- What the problem is and what someone could do with it
- The steps to reproduce it, or a proof of concept
- Which part is affected (the website, an API endpoint, the sign-in, the iOS app hand-off, a dependency)
- Anything you know about how to fix it

Please don't include other members' personal data in your report. Describe the field and the request that exposed it instead.

## What to expect

This is a small project, so please be patient. We aim to:

- acknowledge your report within 7 days
- tell you whether we've been able to confirm it, and what we plan to do, within 30 days
- keep you updated until it is fixed

Once it is fixed, we will publish a security advisory and credit you, unless you'd rather not be named. Please give us 90 days from your report before you publish anything yourself, unless we agree a different date with you.

There is no bug bounty, so we can't pay for reports.

## Scope

In scope:

- the code in this repository, including the website and the AWS Lambda functions in `src/lambdas`
- this project's side of signing in (the `acs`, `auth` and `logout` functions, and the hand-off to the iOS app through its `triratna-order://` link)
- the live site at triratna.directory and its API at api.triratna.directory

Out of scope, so please report these to their owners:

- the Order's single sign-on service itself, and the Order Office's systems
- the iOS app itself, apart from how it signs in through this site
- Google Maps, AWS, GitHub and other third-party services
- problems that need a device that is already compromised, or physical access to someone's device

## Testing responsibly

The live site holds real people's personal data, so when looking for problems please:

- use only your own account, and only if you are entitled to one
- stop as soon as you can show that someone else's data could be reached, and where you can, show it using your own record instead
- don't keep, share or collect other members' personal data, report the problem straight away, and confirm to us that you've deleted anything you got hold of
- don't change or delete anyone else's data. Updating your own contact details in the Directory changes your Order Register record, so only enter details that are correct for you, and put them back afterwards
- don't run automated scanners, load tests or denial-of-service attacks against the live site
- don't try social engineering or phishing against members or maintainers

If you make a good-faith effort to follow this policy, we will treat your research as authorised as far as we are able to, we won't take or support legal action against you, and if anyone else does, we will make it known that you followed this policy. We can't authorise testing of systems we don't run, or make promises on behalf of the Triratna Trust, the Order Office or anyone else.

If your research gave you access to other people's personal data, we and the Triratna Trust may have to tell the Information Commissioner's Office. If we do, we'll let you know.
