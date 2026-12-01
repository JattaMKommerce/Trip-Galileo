# Hannah on TripGalileo

Hannah, the virtual receptionist first built for Nexora, is the first thing visitors see on
tripgalileo.com: a video-call style welcome page in front of the business site ("/"). Same face,
voice and brain as on Nexora; TripGalileo knowledge, colours and actions.

| File | What it does |
|---|---|
| `public/hannah/hannah.js` | The welcome page, conversation, guided tour, and actions on the site |
| `public/hannah/hannah-face.js` | Her portrait animated in WebGL (lip sync, blinks, breathing) |
| `public/hannah/hannah-voice.js` | Her Groq voice (via `/api/hannah.php`), browser voice as fallback, and listening |
| `public/hannah/hannah-brain.js` | Picks her answer from the knowledge base |
| `public/hannah/hannah-knowledge.json` | **Everything she knows. Edit this to train her.** No prices or promises. |
| `public/hannah/img/` | Her portrait plate, face rig and chat avatar |
| `public/api/hannah.php` | Server: AI answers (`openai/gpt-oss-20b`) and voice (Orpheus `hannah`) via Groq. Holds the key. |

**When she shows:** first visit to `/` in each browser session. `?welcome` shows her again,
`?skipwelcome` skips her, `?hannahlocal` turns AI and the cloud voice off. "Talk to Hannah" in the
business hero (any element with `data-tg-hannah`) opens her again.

**What she does:** asks the visitor's name and who they are (travel business / traveller / just
exploring), answers questions, gives a guided tour while the page scrolls (video, product, AI, how
to start, app, marketplace), opens the marketplace for travellers, and takes demo requests
(name → phone → email). Demo requests are saved straight into the CRM as leads
(source `demo-request`, "via Hannah").

## Going live (once)

1. **Groq voice terms:** console.groq.com → Playground → model `canopylabs/orpheus-v1-english`,
   accept the terms. Until then her voice falls back to the browser's (`model_terms_required`).
2. **The key, never in public_html or git:** in cPanel File Manager, in your home folder (the level
   *above* `public_html`), create `tripgalileo-secrets.php`:
   ```php
   <?php return ['GROQ_API_KEY' => 'gsk_your_key_here'];
   ```
3. Upload the website build as usual (it includes `hannah/` and `api/hannah.php`).
4. Check: open tripgalileo.com/?welcome and ask her a question. Problems show in the browser console
   as `[Hannah] ... unavailable` (`not_configured` = key file not found).

**Local development:** `GROQ_API_KEY=gsk_... php -S 127.0.0.1:8096 -t public` alongside `npm run dev`
(Vite passes `/api/hannah.php` to it).
