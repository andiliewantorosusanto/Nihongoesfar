# Nihongo Notto

Nihongo Notto is a Japanese study notebook for learners who want to revisit a lesson, look up a reading, and practice. It brings explanations, reference tables, examples, and exercises together so you can move from “I’ve seen this before” to using it yourself.

It is useful alongside classes or self-study: review a confusing particle, check a verb form, learn words that use a kanji, or work through a few questions on a topic you want to remember.

## What you can study

- **Kana:** learn hiragana and katakana sounds, combinations, and stroke order.
- **Grammar:** revisit sentence patterns through explanations, worked examples, and guided practice. Sentence colors help connect Japanese phrases with their readings and English meanings.
- **Kanji:** check readings, explore compound words, and practice writing.
- **Vocabulary and adjectives:** look up words, meanings, readings, example sentences, and useful word forms. Guides to adjective sentence patterns and tenses live in Grammar.onunciation changes. Both tools are available from the top-right controls.

## JLPT N5 practice

Open **JLPT N5** in the sidebar, choose 10, 25, 50 or a full section, then pick Vocabulary, Grammar & reading, or Listening. Questions and choices shuffle each round. Check the explanation after answering, save vocabulary to Review, or retry missed questions at the end. Scores count correct answers in this round only.

Listening uses your browser’s Japanese voice. Choose **Play audio** to listen again or **Show transcript** to read along. These are original study exercises based on the [N5 sections](https://www.jlpt.jp/e/guideline/testsections.html). The round sizes and raw scores are for practice.

### Add N5 questions

Edit the JSON arrays in [content/jlpt-n5](content/jlpt-n5). The app calculates section sizes from these files.

- In `vocabulary.json`, append four existing N5 spellings as one group, for example `["上", "下", "右", "左"]`. Use words from the vocabulary and adjective books with distinct readings. Positions one and three ask for readings, two and four ask for spellings. Each group adds four questions with notebook examples available in Review.
- In `grammar.json`, use `（　）` for the blank and leave `question` empty.
- In `reading.json`, write a short passage in `text` and a Japanese question in `question`.
- In `listening.json`, write the spoken line in kana in `text`. Leave `question` empty for a natural reply or supply a comprehension question. Play it aloud to check pronunciation.

Put the correct answer first in `choices`. Include two distractors for listening or three for grammar and reading. Check that only one choice fits and explain the clue in English. For example, append this object to the grammar array.

```json
{
  "text": "えんぴつ（　）名前を 書きます。",
  "question": "",
  "choices": ["で", "へ", "を", "と"],
  "explanation": "で marks the tool used to write your name."
}
```

Run `npm run jlpt:check` to check the banks and shuffled rounds. Run the static build and tests before committing.

## Review

Open **Review** and choose **Study 10 new words** for a shuffled round from the notebook. Choose vocabulary, adjectives, or both. Each rating saves that word and schedules its next review. Ending early leaves unrated words available for another round.

To schedule a specific word immediately, choose **Save to review** on a vocabulary, adjective, or kanji entry, or use the bookmark beside a compound or grammar lesson word.

**Start review** includes the cards due when you start. Recognition, recall, and reading share one schedule per word. Reading skips cards without a distinct reading. **Again** and **Hard** reset the interval to one or ten minutes. **Good** starts at one day and **Easy** at four days.

Cards and schedules save automatically in this browser using IndexedDB. Clearing site data removes them. They do not sync across devices.

### Writing from memory

Open **Kana** or **Kanji** and choose a script under **Write from memory**. Each round shuffles all 46 basic hiragana, 46 basic katakana, or the available kanji. In **Recall**, draw from the prompt, check the whole attempt, then rate it. Each rating saves immediately. **Review → Writing practice** lets you revisit due characters separately from word cards.

**Copy** shows a model above the pad and **Trace** shows a guide underneath your strokes. Neither changes the writing schedule. Drawings stay on the pad for the current attempt only.

## Run locally

Requires Node.js 24 or newer.

```sh
npm ci
npm run dev
```

Open **http://127.0.0.1:5173**.

To build and preview the site:

```sh
npm run build
npm start
```

Open **http://127.0.0.1:4173**. The site runs in the browser and uses the learning material bundled with it.

## Contributing

Edit grammar in small topic YAML files under `content/grammar/`; `npm run content:build` generates `public/grammar.json`. See the [grammar authoring guide](docs/grammar-authoring.md) for reusable sentence templates and multi-blank questions. Other learning material lives in the subject JSON files under `public/`. See the [maintenance guide](docs/maintenance.md) for content editing, project structure, hosting, and dictionary updates.

Before committing changes, run:

```sh
npm run format:check
npm run build:static
npm run test:static
```

## Credits

Explanations and examples are authored for this notebook, with reference to Japan Foundation IRODORI/MARUGOTO and Tokyo University of Foreign Studies language modules.

Kanji stroke paths come from KanjiVG © Ulrich Apel and contributors, CC BY-SA 3.0. Compound words come from JMdict © James William Breen and the Electronic Dictionary Research and Development Group, CC BY-SA 4.0. See [the full credits](public/credits.html) for attribution and source details.
