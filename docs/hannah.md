# Hannah on TripGalileo

Hannah, the virtual receptionist first built for Nexora, is the first thing visitors see on
tripgalileo.com: a video-call style welcome page in front of the business site ("/"). Same face,
video clips and brain as on Nexora (the real talking video Hannah: Kokoro v| File | What it does |
|---|---|
| `public/hannah/hannah.js` | The welcome page, conversation, guided tour, and actions on the site |
| `public/hannah/hannah-video.js` | Plays her real talking clips (one per sentence), name clips and idle loop |
| `public/hannah/video/` | `manifest.json` (sentence → clip), `idle.mp4`, `poster.jpg`, `names/` (796 names), clips |
| `public/hannah/hannah-voice.js` | Listening (microphone) |
| `public/hannah/hannah-brain.js` | Picks her answer from the knowledge base |
| `public/hannah/hannah-knowledge.json` | **Everything she knows. Edit this to train her.** No prices or promises. |
| `public/api/hannah.php` | AI answers (Groq `openai/gpt-oss-20b`) for questions her knowledge doesn't cover. Holds the key. |
| `scripts/hannah/` | Clip list, Kaggle notebook builder, clip installer |

## Her talking clips

Every sentence she says is a real video clip matched by its exact text. 18 general sentences and all
796 names are reused from Nexora; TripGalileo's own sentences (66) are made in a Kaggle notebook.
A sentence without a clip (or an AI answer) is shown in writing beside her live video.

After changing `hannah-knowledge.json`:
1. `python3 scripts/hannah/make_clip_list.py` (lists sentences, marks which already have a clip)
2. `python3 scripts/hannah/make_notebook.py` → `scripts/hannah/tripgalileo_hannah_clips_kaggle.ipynb`
3. kaggle.com → New Notebook → File → Import notebook → that file. Session options: **GPU T4 x2**,
   **Internet On**. Save Version → **Save & Run All (Commit)**. When done: Output →
   download `tripgalileo_hannah_clips.zip` to Downloads.
4. `python3 scripts/hannah/install_clips.py` (installs them, updates the manifest, bumps the version)
5. Build and upload as usual.

ss-20b`) and voice (Orpheus `hannah`) via Groq. Holds the key. |

**When she shows:** first visit to `/` in each browser session. `?welcome` shows her again,
`?skipwelcome` skips her, `?hannahlocal` turns AI and the cloud voice off. "Talk to Hannah" in the
business hero (any element with `data-tg-hannah`) opens her again.

**What she does:** asks the visitor's name and who they are (travel business / traveller / just
exploring), answers questions, gives a guided tour while the page scrolls (video, product, AI, how
to start, app, marketplace), opens the marketplace for travellers, and takes demo requests
(name → phone → email). Demo requests are saved straight into the CRM as leads
(source `demo-request`, "via Hannah").

## Going live (once)

1. **The key, never in public_html or git:** in cPanel File Manager, in your home folder (the level
   *above* `public_html`), create `tripgalileo-secrets.php`:
   ```php
   <?php return ['GROQ_API_KEY' => 'gsk_your_key_here'];
   ```
   Without it she still works; she just answers only from her knowledge file.
2. Upload the website build as usual (it includes `hannah/` and `api/hannah.php`).
3. Check: open tripgalileo.com/?welcome.

**Local development:** `GROQ_API_KEY=gsk_... php -S 127.0.0.1:8096 -t public` alongside `npm run dev`
(Vite passes `/api/hannah.php` to it).

## Deploying the website

Every push to `main` on GitHub (JattaMKommerce/Trip-Galileo) builds the site and uploads it to
Hostinger (`.github/workflows/deploy.yml`). It only adds/replaces the new site's files in
`public_html`; `/crm` and the old PHP files are never deleted. The CRM API key lives in
`domains/tripgalileo.com/crm-config.php` (outside `public_html`).
