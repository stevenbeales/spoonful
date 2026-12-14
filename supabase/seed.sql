-- Starter groups. Meetups are created by moderators in the app (/admin).
insert into public.groups (slug, name, description, guidelines) values
  ('newly-diagnosed', 'Newly diagnosed', 'Questions welcome, no matter how basic. Peer mentors check in daily.',
    array['No question is too basic.', 'Share what helped you; offer advice only when asked.']),
  ('pacing', 'Pacing & the energy envelope', 'Staying inside your limits, logging, and learning from setbacks.',
    array['Logs and summaries welcome.', 'Setbacks are data, not failures.']),
  ('sleep', 'Sleep & rest', 'Wind-down routines, rest breaks and the 3 a.m. club.', '{}'),
  ('flare-support', 'Flare support', 'A quiet room for hard days. Reply with care; advice only if asked.',
    array['Use a content note for flare details.', 'Comfort first. Advice only if asked.']),
  ('gentle-movement', 'Gentle movement', 'Stretching, walking, warm-water exercise, at your own pace.', '{}'),
  ('partners-caregivers', 'Partners & caregivers', 'For the people who love us and want to understand.', '{}'),
  ('working', 'Working with fibro', 'Accommodations, part-time paths, telling your manager.', '{}')
on conflict (slug) do nothing;
