// The editing guidelines. Sections and rules are numbered by their place in
// this list (1, 1.1, 1.2 …), so nothing here carries its own number.
// `good` and `bad` are short examples; `list` is a set of examples in order.

export const GUIDELINES = [
  {
    title: 'Getting Started',
    rules: [
      {
        title: 'What community editing is for',
        text: 'Time Machine is an archive of the Doraemon franchise, built by the people who love it. Every edit should make an entry more complete or more correct for the next visitor.',
      },
      {
        title: 'How contributions work',
        text: 'Change an entry or suggest a new one, then send it for review. A checker reads it before it goes on the site, and you can follow it in My contributions. Staff can edit the archive directly, and the same rules apply to them.',
      },
      {
        title: 'Check before you add',
        text: 'Search for the English title, the Japanese title and the episode number first. If the entry exists, improve it instead of making a second one.',
      },
    ],
  },
  {
    title: 'Editing Rules',
    rules: [
      {
        title: 'Be accurate',
        text: 'Only add what you can confirm. Leave a field empty when you do not know: an empty field is better than a guess.',
      },
      {
        title: 'Use reliable sources',
        text: 'Prefer the episode itself, official websites, broadcaster listings, and official books or releases. Fan wikis can point you in the right direction, but check what they say. Put your source in the note.',
        good: ['Date taken from the TV Asahi episode list, link in the note.'],
        bad: ['“I think it aired around then.”'],
      },
      {
        title: 'Avoid duplicates',
        text: 'One entry for each episode, movie, character and gadget. Other names go in Alternate titles or Aliases, not in a new entry.',
      },
      {
        title: 'Keep verified information',
        text: 'Do not remove or replace information that has a source unless you have a better one. Explain why in your note.',
      },
      {
        title: 'No vandalism',
        text: 'No jokes, spam, false information, or emptied fields. Edits like that are declined and can lead to a ban.',
      },
      {
        title: 'Respect each other',
        text: 'Assume the other person meant well. If you disagree, talk about the source, not about the person.',
      },
    ],
  },
  {
    title: 'Naming Conventions',
    rules: [
      {
        title: 'Episodes with more than one segment',
        important: true,
        text: 'The main episode title is always the title of the FIRST segment. Never join all the titles together, and never invent a title that covers them all. Every segment keeps its own title, in the original broadcast order. In the editor, put the first segment’s title in “Episode name”, also when it was filled in as “Episode 1”.',
        list: {
          label: 'An episode with these three segments:',
          items: ['The Fishing Pond in My Study Room', 'The Time Machine Disappeared!!', 'Remember! The Excitement of That Day'],
        },
        good: ['The Fishing Pond in My Study Room'],
        bad: [
          'The Fishing Pond in My Study Room / The Time Machine Disappeared!! / Remember! The Excitement of That Day',
          'The Time Machine Disappeared!! (this is the second segment)',
          'The Fishing and Time Machine Special (invented)',
        ],
      },
      {
        title: 'Use official titles',
        text: 'Use the official English title when there is one. Do not shorten it, improve it or add to it.',
        good: ['Heart Cologne'],
        bad: ['Heart Cologne (funny episode!)'],
      },
      {
        title: 'Capitalization',
        text: 'Capitalize the main words of an English title. Keep small words such as “the”, “of” and “in” lowercase, unless they come first or last.',
        good: ['The Fishing Pond in My Study Room'],
        bad: ['the fishing pond in my study room', 'THE FISHING POND IN MY STUDY ROOM'],
      },
      {
        title: 'Spelling and punctuation',
        text: 'Copy the spelling and punctuation of the official title, including marks such as “!!”. Check names letter by letter.',
        good: ['Shizuka'],
        bad: ['Shizuca'],
      },
      {
        title: 'Translations',
        text: 'If there is no official English title, translate the Japanese one plainly and say so in your note. The original goes in the Japanese title field, in Japanese writing.',
        good: ['English: Heart Cologne. Japanese: ココロコロン'],
        bad: ['English: Heart Cologne ココロコロン'],
      },
      {
        title: 'Stay consistent',
        text: 'Call a character or gadget by the name its own page uses, everywhere. Put other known names in Aliases.',
      },
    ],
  },
  {
    title: 'Writing Standards',
    rules: [
      {
        title: 'Write it yourself',
        text: 'Use your own words. Do not paste text from wikis, streaming services or other websites, even with a few words changed.',
      },
      {
        title: 'Stick to the facts',
        text: 'Describe what happens or what something does. Leave out theories and anything the source does not show.',
        good: ['Nobita uses a gadget to study for a test.'],
        bad: ['Nobita probably uses the gadget because he secretly wants to impress Shizuka.'],
      },
      {
        title: 'Stay neutral',
        text: 'No opinions, ratings or praise. Let the reader decide.',
        good: ['Doraemon and Nobita travel to the past.'],
        bad: ['In this amazing episode, Doraemon and Nobita go on the best trip ever!'],
      },
      {
        title: 'Keep it clear and short',
        text: 'Write full sentences in the present tense, with correct grammar. A few good sentences are enough, so skip filler such as “In this episode we see that…”.',
      },
    ],
  },
  {
    title: 'Images',
    rules: [
      {
        title: 'Relevance',
        text: 'The picture must show this exact episode, movie, character or gadget, from the right version of the series.',
      },
      {
        title: 'Quality and resolution',
        text: 'Use the sharpest original you can find. Do not enlarge a small picture: it only gets blurry.',
      },
      {
        title: 'Proportions and cropping',
        text: 'Never stretch or squash a picture. Crop away black bars and player buttons, but keep the subject whole.',
      },
      {
        title: 'Compression',
        text: 'Avoid pictures with blocky or smudged areas. Take the original file, not a screenshot of a screenshot.',
      },
      {
        title: 'Watermarks',
        text: 'No watermarks, website logos, added text or borders. Do not edit a watermark out: find a clean picture.',
      },
      {
        title: 'Duplicates',
        text: 'Do not add a picture the entry already has, or several frames that look almost the same.',
      },
      {
        title: 'Official or fan-made',
        text: 'Use official artwork and frames from the show. Fan art, edits and AI-generated pictures do not belong in an entry.',
      },
      {
        title: 'Copyright',
        text: 'Pictures belong to their owners. Add only what is needed to show the entry, say where it came from in your note, and never upload private or leaked material.',
      },
    ],
  },
  {
    title: 'Common Mistakes',
    rules: [
      { title: 'Duplicate entries', text: 'Search by title and number before you add something.' },
      { title: 'Wrong main title', text: 'With several segments, the main title is the first segment’s title. See 3.1.' },
      { title: 'Wrong segment order', text: 'Keep the order of the original broadcast, not alphabetical and not by favourite.' },
      { title: 'Unofficial titles', text: 'Fan names and nicknames are not main titles. They can go in Alternate titles.' },
      { title: 'Unsupported information', text: 'If you cannot say where you found it, leave it out.' },
      { title: 'Opinions in descriptions', text: 'Words such as “best”, “funny” or “boring” are a sign to rewrite the sentence.' },
      { title: 'Copied text', text: 'Write the description again in your own words.' },
      {
        title: 'Wrong dates',
        text: 'Use the first broadcast in the original country, written as year-month-day. If you only know the month or the year, enter just that and set the date precision.',
        good: ['2005-04-15', '2005-04 (month only)'],
        bad: ['15/04/05', '2005-04-01 (when the day is not known)'],
      },
      { title: 'Poor images', text: 'Blurry, stretched, watermarked or unrelated pictures are declined. No picture is better than a bad one.' },
      {
        title: 'Information in the wrong field',
        text: 'Each field holds one kind of information. Your sources and messages to the checker go in the note, not in the description.',
      },
    ],
  },
];
