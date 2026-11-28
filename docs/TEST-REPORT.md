# Test report

Environment: Node v20.20.2, PostgreSQL 17.12, Chrome 130 (headless).
Run with the server up (`npm start`).

```
$ npm test
== Health ==            ✔ server is up
== Login ==             ✔ admin can log in · ✔ traveller can sign up · ✔ signup rejects bad input
== Admin adds 3 packages ==  ✔ 3 packages created · ✔ traveller cannot create (403) · ✔ validation rejects bad values
== Search ==            ✔ search finds the right package
== Traveller books for 2 people ==
                        ✔ booking created
                        ✔ server ignored the browser total (sent 1, saved 200000)
                        ✔ destination_name copied from the package
                        ✔ second booking on the same date is refused
                        ✔ past travel date is refused · ✔ 11 passengers refused · ✔ bad email refused
                        ✔ a package that does not exist is refused
== Traveller changes to 3 people ==
                        ✔ total recalculated to 300000
== Privacy ==
                        ✔ another traveller sees none of these bookings
                        ✔ another traveller cannot open the booking by id (403)
                        ✔ no token means no data (401)
                        ✔ the admin sees all bookings
                        ✔ a package with a live booking cannot be deleted
                        ✔ a traveller cannot confirm their own booking (403)
== Traveller cancels ==
                        ✔ a traveller cannot hard-delete (admin only, 403)
                        ✔ but a traveller CAN cancel their own booking
== Admin cleans up ==   ✔ admin can confirm a cancelled booking · ✔ admin can delete the booking

===== 29 passed, 0 failed =====

$ npm run test:upload
✔ package with a PNG is created · ✔ database stores an image link · ✔ the file really exists on disk
✔ a .txt file is refused (400)
✔ a 3MB image is refused (400)
✔ the package is deleted · ✔ the image file was deleted as well
===== 7 passed, 0 failed =====
```

## Browser check (headless Chrome, real clicks)

```
login -> /my-bookings.html
search: 6 cards -> 1 for "Zanz"
client validation message: "Enter a valid email address"
live total for 2 pax: ₦1,240,000
my trips: Zanzibar, Tanzania · Pending · 28 Nov 2026 · 2 passengers · ₦1,240,000
after edit: ... 3 passengers ... ₦1,860,000
admin counters: total 1 | upcoming 1 | value ₦1,860,000
empty package form error: "Destination must be at least 3 characters"
traveller opening /admin.html -> BLOCKED ✔
console errors: none
```

Screenshots: `docs/screenshot-admin.png`, `docs/screenshot-mobile.png`.
