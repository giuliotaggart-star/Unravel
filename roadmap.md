# Roadmap

## Open
- Poll collection address (Google Apps Script URL) — waiting on Giulio
- Prize voucher type undecided — keep wording generic ("a £50 voucher"), never name a retailer
- Giulio to read and approve drafted copy: UCAS founder note, new For teachers lines, Solo explore "why it matters"
- Privacy notice: state how long entries and poll rows are kept

## Done
- Dress rehearsal on 9 December (Chromebook, phone and desktop sizes, a slow connection, a refresh mid-lab, device storage refused, wifi cut as the poll is sent): every level of the lab, the report writer and both polls run with no errors and no dead ends
- Found and fixed in that rehearsal: nine colours outside the sRGB range (the Level 2 card turned yellow when faded without GPU drawing); an error on every page opened directly; a blank page while loading on slow wifi; Clear wiping a report with no undo; Back links too small to tap; the poll looping when device storage is refused; a poll row lost if the wifi dropped as it was sent; no way from the report writer to the exit poll; a results tip that called the report's numbers "detail"
- Poll analysis (`tools/poll-analysis/`): the sheet's export in, a one-page summary with four figures out, tested on made-up rows
- Browser-tab icon is now an Unravel mark; it was the Imperial wordmark, which the project's own rule keeps off the site until permission is confirmed
- Journey checked end to end in a browser at desktop and phone width (poll, background, data, lab, report writer, exit poll): no errors, no sideways scrolling, and the only request that leaves the site is the anonymous poll row
- Warm-up poll asks for the year group before sending, so class results can be compared; every chapter page now has a top-level heading for screen readers
- AI writing tutor: written up as a specification only (`tools/ai-tutor/SPEC.md`), not built, with the reasons and the decisions it needs
- Deploys fixed: the site address now follows the repository's name (it broke when the repo was renamed to Unravel), and the install step no longer fails when Lovable bumps a dependency
- Fonts ship with the site, so no page loads anything from another website; privacy notice updated to match
- New hand-drawn illustrations: side view of the brain with the middle temporal gyrus marked, a lens on the cortical layers, nuclei, an opened nucleus with mRNA, and each cell type with its real shape; the data walkthrough shows one dot per donor
- Report writer: "Check my report" gives private, on-device feedback on each part (one thing done well, up to two to try next); nothing is sent anywhere and nothing is written for the student
- Accuracy pass against Gabitto et al. (2024): published-study lines made exact, a limitation added that the paper left 11 High donors out of its gene-activity comparisons, age-note p-value matched to the site's own test
- UCAS page: the worked example is now a made-up, unrelated topic, so there is nothing on-topic to copy
- Contact: Giulio (Founder) and Solly (Co-founder) side by side with a shared mission; Solly’s photo space awaits upload.
- Lesson opening: reviewing a topic first, six report parts, an Alzheimer’s-only topic spotlight and a warm-up poll button
- Contact email is now the project inbox unravel.outreach@gmail.com everywhere (contact page, teachers, privacy, terms)
- Lesson navigation: one purple Next button at completion; duplicate Skip ahead links hidden on both polls, What is dementia and the data walkthrough
- Confidence ratings are now required in both polls (and the "looking back" rating in the exit poll); the send button stays disabled with a short hint until they are answered
- Teacher page: OCR Module 6 now points to 6.1.1 Cellular control; Edexcel A (Salters-Nuffield, 9BN0) Topic 8 Grey Matter added
- About: "practise" (verb) spelling fixed
- Home headline: Giulio chose to keep "A taste of university science" as the big line
- Audit batch 5: teacher-page accuracy, safeguarding and accessibility sections, UCAS notes instead of a pasteable sentence, Solo explore multiple-comparisons caution, generic voucher wording, all placeholder text removed
- Contact: real email giulio.taggart@gmail.com replaces the placeholder
- Solo explore: "Write up what you found" is now its own full-width lavender band section, set well below the track options
- About: thread now runs from the school badge into the university badge (continuous, drawn underneath both)
- About: bridge graphic moved directly under "Bridging the gap", all other info below it
- About: "The Benefits" heading made big and bold
- About: Imperial line quieter (slim rule + smaller wordmark) but still visible
- Contact: full photo on the left, Imperial wordmark top-right, name and profile below, email at the foot of the text column
- [x] Report writer page with tips (feedback agent later — not now)
- [x] Fix overlap on data step 3 graphic
- [x] Audit batch 1: real-data flag, poll science wording, citations, contrast, phone tabs
- [x] Audit batch 2: topic intro merged into warm-up poll, hidden answers, confidence ratings, exit poll with reveal
- [x] Audit batch 3: lab levels reordered (L2/3 → Sst → microglia), Gabitto citation on findings, age and APOE4 notes
- [x] Audit batch 4: privacy notice, competition terms, 4-group menu, consistent naming (the lesson / the lab)
- [x] Imperial wordmark removed from About and Contact; plain text attribution instead (no brand permission)
