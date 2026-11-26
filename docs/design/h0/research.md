# Stanza home: design research (2026-11-26)

Research agent, for the H0 design round (PLAN.md §4c). Nothing in the repo was changed.

## How to read this

- **Method.** About 90 web searches. Opening the pages themselves was mostly blocked by this session's network: `cdn.jsdelivr.net`, `www.mintlify.com`, `www.925studios.co`, `dukope.com` and Wikipedia (by curl) would not open. `raw.githubusercontent.com` did open.
- **Tags.** A claim marked **[fetched]** comes from my own reading of the page. Every other claim comes from the search engine's summary of the linked page, so it is second-hand. Check those against the page before quoting them to anyone.
- **"Not done before"** can't be proven. Where I say it, I list the exact searches I ran and what came back.
- **Numbers** are from the cited source unless marked "rough estimate".
- **Licences.** Stanza takes ideas only, never assets or code. Licences are noted where they matter, fonts most of all.

---

## 1. The "AI-coded / generic" catalogue

### 1.1 What the commentary says

The most useful sources are the ones the AI tools are steered by, because they name the defaults exactly.

- **Anthropic's own `frontend-design` skill [fetched]** names these as generic defaults to avoid ([SKILL.md](https://raw.githubusercontent.com/anthropics/skills/main/skills/frontend-design/SKILL.md)). Quoted:
  - "a near-black background with a single bright acid-green or vermilion accent"
  - "tinted near-black (#0B0B0B, #111) standing in for black"
  - "a monospace face for small data labels"
  - "a warm cream background (near #F4F1EA) with a high-contrast serif display"
  - "a terracotta or warm-clay accent (often near #D97757 …)"
  - "content chopped into identical rounded cards, one border-radius on everything regardless of hierarchy"
  - "gradient washes as decoration"
  - "a tracked-out ALL-CAPS eyebrow label above every heading"
  - "fade-and-slide-up entrances on each section and hover transitions on every card are the generic default"
  - fonts chosen because they are "the default families you would reach for on any other project"
  - Its blog post gives the original diagnosis: unguided LLMs produce "Inter fonts and purple gradients on white backgrounds" ([claude.com blog](https://claude.com/blog/improving-frontend-design-through-skills)).
- **Refero's anti-slop reference [fetched]** ([anti-ai-slop.md](https://raw.githubusercontent.com/referodesign/refero_skill/f78b4eccf112d7a179b92afeafdd7e8684560ac2/references/anti-ai-slop.md)) lists:
  - indigo/violet accents
  - "cards everywhere" (rounded, shadowed boxes by default)
  - "dark mode by default"
  - "calm editorial serif on autopilot": cream background, oversized serif, one italic word, olive/clay/terracotta accents
  - the decorative one-word treatment
  - emoji as icons
  - a left accent stripe
  - "reference averaging": blending strong references into a safe middle
- **Laith0003 ux-skill [fetched]** ([README](https://raw.githubusercontent.com/Laith0003/ux-skill/main/README.md), [ban list](https://github.com/Laith0003/ux-skill/wiki/Anti-AI-slop-ban-list)) has lint rules such as:
  - `purple-to-blue-gradient`, `three-equal-card-grid`, `centered-everything-hero`, `pill-rounded-full-everywhere`, `inter-as-display`, `default-font-only`
  - `timing-300ms-default`, `glass-morphism-default`, `noise-texture-overlay`, `emoji-bullet-marker`
  - "dead empty states" (copy agent)
- **The "Claude aesthetic" in the press.** Kyle Chayka (The New Yorker) described "beige and cream backgrounds, rusty orange accents, large serif typefaces that are italicized and highlighted". I could not reach the original, so this is from second-hand reports: [Northeast Times](https://northeasttimes.com/2026/07/31/ai-design-tools-are-making-every-website-look-the-same/), [pxlnv linklog](https://pxlnv.com/linklog/claude-aesthetic/) and [IBTimes SG](https://www.ibtimes.sg/why-so-many-ai-built-websites-are-starting-look-same-91292).
  - One report says the AI look "clusters around three looks": cream + big serif + terracotta; near-black + one acid-green accent; a newspaper layout with hairline rules (same sources).
  - A DesignArena analysis of 64,000+ generated sites is said to tie Anthropic to "dark, glowing purple" and OpenAI to "cream and italic serif". I found only a second-hand summary ([Digg](https://digg.com/ai/l16co22b)).
- **Other practitioner lists**, all consistent with the above:
  - Inter and other overused fonts; purple-blue gradients; "rounded-2xl cards, navbar-with-pill-button" ([925studios](https://www.925studios.co/blog/ai-slop-design-tells); the page wouldn't open, summary only)
  - everything wrapped in rounded boxes with shadows because it feels "safe" ([Kosta Canatselis](https://world.hey.com/kostac/spot-the-slop-a-ui-designer-s-guide-to-fixing-ai-defaults-4c448c9c))
  - the "default grammar" of rounded cards, neutral sans, soft gradients ([uxdesign.cc](https://uxdesign.cc/ai-made-everyone-a-creator-not-a-designer-e28deb6e603b))
  - glassmorphism bento grids ([Medium](https://medium.com/design-bootcamp/glassmorphism-the-most-beautiful-trap-in-modern-ui-design-a472818a7c0a), [aismells](https://aismells.pages.dev/bento-box-sprawl.html))
  - terracotta near #D97757 and "a monospace face for small labels" as template chrome ([capitalandcompute](https://capitalandcompute.net/blog/fix-ai-slop-design/))
  - Instrument Serif or Fraunces on cream as the "Claude/Anthropic house style" ([claudecodehq](https://claudecodehq.com/playbooks/distinctive-frontend-design))
- **Music-player specific.** Circular album art inside a progress ring is an off-the-shelf component:
  - a Framer marketplace "MusicPill": circular art in an animated ring, in a pill ([Framer](https://marketplace.framer.com/marketplace/components/musicpill))
  - an Android "Circular Music ProgressBar" library ([GitHub](https://fr.github.com/aliab/circular-music-progressbar))
  - Chrome's own guidance for drawing a ring with `conic-gradient()` and a mask ([Chrome for Developers](https://developer.chrome.com/docs/modern-web-guidance/guides/ui-components/progress-ring))

### 1.2 Warning for the *new* direction: pixel is not immune

- **Vercel shipped Geist Pixel on 2026-02-06**: five pixel shapes (Square, Grid, Circle, Triangle, Line), OFL ([Vercel blog](https://vercel.com/blog/introducing-geist-pixel)). Pixel type is now part of the default tech-startup kit.
- One agency calls 2026 pixel art's "biggest moment since the Flash era" ([sage.agency](https://sage.agency/blog/websites-that-use-cool-pixel-art-design/)).
- A developer post says pixel fonts look current "paired with … dark mode, glassmorphism and AI-style dashboards" ([DEV](https://dev.to/hestia_00/why-pixel-fonts-still-slap-in-2026-5bjo)). That combination is itself the next generic look.
- Nothing's dot-matrix language is now sold as a shadcn "design system" ([shadcn.io/design/nothing](https://www.shadcn.io/design/nothing)).
- Domus covered a satirical player concept, "Pony", that mocks "the ubiquity of the toy-chic design aesthetics popularized by Teenage Engineering" ([Domus](https://domusweb.it/en/news/gallery/2024/05/10/the-ai-fever-dream-of-the-pony-portable-music-player.html)).
- **Reading:** a pixel grid alone won't stop the home reading as generic. Pixel type on a dark card with one red accent is the 2026 version of the same template.

### 1.3 Mapped to the current player (typical.png, idle.png, `themes/t1-default/theme.css`)

| Tell (source) | T1 commits it? | Where |
|---|---|---|
| Tinted near-black bg #0B0B0B/#111 (Anthropic skill) | **Yes** | `--mp-bg: #0b0b0d` |
| Near-black + single vermilion accent (Anthropic skill); terracotta/clay accent (refero, Chayka) | **Yes** | `--mp-accent: #c1432e`, on the ring, volume slider and badge |
| Cream near #F4F1EA (Anthropic skill) | **Yes, as the text colour** | `--mp-fg: #f2f0ea`, the title |
| High-contrast serif display / "editorial serif on autopilot" (Anthropic, refero) | **Yes** | Georgia bold title |
| Monospace for small data labels (Anthropic, capitalandcompute) | **Yes** | Courier New for artist, album, times, badge |
| Default font families (Anthropic) | **Yes** | Georgia and Courier New are OS defaults |
| Rounded cards, one radius everywhere, soft shadows (Anthropic, refero, Kosta) | **Yes** | 24px card radius with a triple soft `--mp-shadow`; 20px control panel with the same shadow |
| `pill-rounded-full-everywhere` (Laith) | **Yes** | pill control bar, round white play button, round slider thumb |
| Circular art in a conic progress ring (stock component: Framer, Android lib, Chrome guide) | **Yes** | `conic-gradient(var(--mp-accent) …)` around clip-path-circle art |
| `centered-everything` (Laith) | **Yes** | single centred column, centred idle text |
| Fade-and-slide-up entrances (Anthropic); `timing-300ms-default`-style motion (Laith) | **Yes** | `t1-line-in`: opacity plus translateY(6px), 400ms, 80ms stagger; `t1-iris-in` on the art. Also breaks the CPU rule (CSS animations) |
| Tracked-out label (Anthropic) | **Partly** | badge: mono, `letter-spacing: .08em`, 0.5px hairline box |
| Gradient washes (Anthropic) | **Partly** | `linear-gradient(145deg, #3a2a26, #1c1614)` placeholder when there's no art (the dark disc in typical.png) |
| Decoration not driven by anything (owner, PLAN §4c) | **Yes, in CSS** | "Collage": rotated, low-opacity title text behind the ring (`::before/::after`). Not visible in this screenshot |
| Dark mode by default (refero) | **Yes** | whole card |
| "Dead" empty state (Laith) | **Yes** | idle.png: a lone centred `[NEEDS COPY]` in a black void, badge below |
| Purple/indigo gradients, glassmorphism, Inter/Geist, bento, emoji icons | No | — |

The owner's own reading in PLAN §4c ("dark rounded card, one loud accent colour, a serif title over monospace details, decoration that isn't driven by anything real") matches the published tell lists almost item for item.

---

## 2. Desktop pets: what's been done

| Project | How the pet relates to its surroundings | Does the environment change? | Source |
|---|---|---|---|
| Shimeji / Shimeji-ee | Uses windows and the taskbar as terrain: climbs window edges, sits on the taskbar, falls | No | [SourceForge](https://sourceforge.net/app/shimeji-ee/), [shimeji-desktop](https://sourceforge.net/projects/shimeji-desktop/) |
| eSheep (Tatsutoshi Nomura, 1995; 64-bit revival by Adriano Petrucci) | Falls to the taskbar, detects and walks on windows | No | [GitHub Adrianotiger/desktopPet](https://www.github.com/Adrianotiger/desktopPet), [toolslib](https://toolslib.net/downloads/viewdownload/183-esheep) |
| oneko / oneko.js | Chases the cursor; no terrain | No | [GitHub (oneko.js fork)](https://github.com/Korbaux/oneko.js) |
| Desktop Goose (Sam Chiet) | **Alters your desktop**: tracks muddy footprints over windows, drags memes and notes on screen, steals the cursor | **Yes, as vandalism** of your space | [Neowin](https://www.neowin.net/news/you-can-finally-have-a-goose-wreak-havoc-on-your-desktop-like-youve-always-wanted/), [SourceForge](https://sourceforge.net/app/desktop-goose/), [PC Gamer](https://www.pcgamer.com/the-horrible-goose-can-now-live-on-your-desktop-and-steal-your-cursor) |
| Bongo Cat (Steam, 2025-03-05) | Sits on the taskbar, taps with your keystrokes and clicks; cosmetic unlocks; up to 100 friends' cats | No | [PC Gamer](https://www.pcgamer.com/games/life-sim/one-of-the-biggest-games-on-steam-right-now-is-bongo-cat-a-cat-with-a-hat-who-smacks-your-windows-taskbar-like-a-bongo-drum-when-you-type), [PC Gamer (multiplayer)](https://www.pcgamer.com/games/life-sim/bongo-cat-still-one-of-the-biggest-games-on-steam-gets-even-bigger-with-multiplayer-you-can-now-have-up-to-100-cats-on-your-screen-at-once-all-of-them-happily-bapping-away-as-their-owners-type) |
| VPet Simulator | Pet in its own window; workshop mods for animations, items, food, themes | Themes only | [Steam](https://store.steampowered.com/app/1920960/VPet_Simulator/) |
| WindowPet (Tauri + React) | Overlay pets with click-through | No | [GitHub](https://www.Github.com/SeakMengs/WindowPet); this search returned nothing about it, so the details are from PLAN.md §4b |
| vscode-pets | My search returned nothing. PLAN.md §4b notes skins as colour variants of one body | — | — |
| Pocket Bird (idreesinc) | Roams the screen; feathers unlock birds; hats; sticky notes that persist; an Obsidian version **lands on images and code blocks** in your notes | Sticky notes only | [itch.io](https://idreesinc.itch.io/pocket-bird), [Obsidian forum](https://forum.obsidian.md/t/introducing-pocket-bird-a-virtual-pet-for-your-obsidian-notes/114218) |
| Clawd (Claude) | User reports: an animated pixel mascot appears above the message composer when a session opens, and leaves once chat starts | No | [claudeissues 102307](https://claudeissues.com/issue/102307-enhancement-video-fragments-in-new-workspace-screen), [70722](https://claudeissues.com/issue/70722-feature-please-let-the-red-alien-mascot-character-clawd-stay-visible-during-chat) |
| Claude Code `/buddy`, codecritter and similar | Terminal/ASCII pet with species, rarity and stats, XP from tool use | No | [MindStudio](https://www.mindstudio.ai/blog/what-is-claude-code-buddy-feature), [codecritter](https://github.com/ygalsk/codecritter) |
| Codex pets / Petdex (May 2026) | Floating overlay with status bubbles about the agent's work; "hatch-pet" generates pets from text or images; community gallery with installer | No | [Engadget](https://engadget.com/2162796/openai-introduces-ai-generated-pets-for-its-codex-app), [Petdex](https://github.com/crafter-station/petdex) |
| Pixel Pals (Christian Selig, 2022) | **The pet lives in a UI element**: it runs around on top of the iPhone's Dynamic Island | No | [Digital Trends](https://digitaltrends.com/mobile/pixel-pals-app-iphone-14-pro-dynamic-island-pet-cute) |
| Desktop Mate (Jan 2025) | 3D mascot sits on window title bars and the taskbar, follows the cursor with its eyes, rides a window you drag | No | [Gigazine](https://gigazine.net/gsc_news/en/20250108-desktop-mate), [Steam](https://store.steampowered.com/app/3301060/Desktop_Mate/) |
| Deskworm (Jan 2026) | A worm that moves when you type or click; hats, crafting, feeding | No. Note the overlap with Stanza's bookworm species | [Steam](https://store.steampowered.com/app/4044170/Deskworm) |
| Rusty's Retirement (2024) | A robot farms a strip along the bottom of the screen | **Yes**: crops and buildings grow, driven by an idle economy | [Steam](https://store.steampowered.com/app/2666510/Rustys_Retirement), [PC Gamer](https://www.pcgamer.com/games/sim/idle-farming-sim-rustys-retirement-allows-you-to-pour-hours-into-farmwork-whilst-still-doing-other-things) |
| Tiny Pasture (2025) | Animals in a desktop strip | Yes, idle economy | [Gamepressure](https://www.gamepressure.com/newsroom/from-rustys-retirement-to-tiny-pasture-the-new-wave-of-desktop-bu/z679b4) |
| Ropuka's Idle Island (2025) | A frog **cuts grass on a resizable island**; the grass is currency; the island grows as you add to it | **Yes**: the pet physically alters its home, driven by currency | [PC Gamer](https://pcgamer.com/games/ive-already-spent-25-hours-with-this-idle-game-where-an-adorable-grass-cutting-frog-keeps-me-company-on-my-desktop-and-its-safe-to-say-im-obsessed), [Steam](https://store.steampowered.com/app/3416070) |
| Desktop Ant Farm Simulator; ANT | Ants dig a dirt grid on the desktop; in ANT the colony "expand[s] beyond the glass into drawers, pipes, walls" | **Yes**: inhabitants alter the habitat | [Steam 3874370](https://store.steampowered.com/app/3874370), [Deku Deals](https://www.dekudeals.com/items/desktop-ant-farm-simulator) |
| Monstarium (coming soon); Bugtopia; Little Ghosties | Monstarium is a bottom-strip terrarium whose monsters climb onto your windows and fall when you move them. Bugtopia has 300+ landscaping items. Little Ghosties is a terrarium you can move and resize | Player-decorated | [Steam Monstarium](https://store.steampowered.com/app/5452930), [Bugtopia](https://store.steampowered.com/app/2988300/Bugtopia/), [Little Ghosties](https://store.steampowered.com/app/4132960/Little_Ghosties) |
| Music-reactive pets: Beat Pet, DiscoCat, Houndour Companion, Moeko-chan, DAWpet | Beat Pet "listens to whatever you are listening to and plays the drums along with it". DiscoCat is audio-reactive. Houndour is a Spotify companion that dances. DAWpet reacts to the DAW | No | [Beat Pet](https://store.steampowered.com/app/4819850), [DiscoCat](https://luviaworks.itch.io/discocat), [Houndour](https://cytherclaw.itch.io/houndourcompanionapp/purchase), [Moeko-chan](https://devpost.com/software/moeko-chan), [DAWpet](https://dasomvibes.itch.io/dawpet) |
| spotiPhyte | A plant that dances to the beat and grows as you play songs from Spotify | Yes, growth with listening | [GitHub](https://github.com/SilverLongjohns/spotiPhyte) |
| Tamagotchi Music Star (2008) | Music-themed Tamagotchi: forms a band and plays instruments; 48×31 screen | No | [TCRF](https://tcrf.net/User:Hwd45/Tamagotchi_Connection_Template/Tamagotchi_Music_Star) |
| Little Computer People (Activision, 1985) | "House-on-a-Disk": a furnished house in which your computer's "occupant" lives | The house is the frame; the person uses it | [C64-Wiki](https://www.c64-wiki.com/wiki/Little_Computer_People), [Giant Bomb](https://giantbomb.com/wiki/Games/Little_Computer_People) |
| Neko Atsume | A yard with a fixed number of item slots (5, expandable to 10); placed items decide which cats visit | Player-decorated | [Neko Atsume wiki](https://nekoatsume.fandom.com/wiki/Goodies), [TechRadar](https://www.techradar.com/how-to/gaming/neko-atsume-tips-and-tricks-1318716) |
| Animal Crossing (grass wear) | **The ground wears where you walk**: each tile loses health per step and regrows slowly | **Yes, from real movement** | [Thonky](https://thonky.com/animal-crossing-new-leaf/grass-wear) |

**Context.** PC Gamer called 2025's "desktop pet renaissance" the year's surprising cozy trend ([PC Gamer](https://www.pcgamer.com/games/the-most-surprising-cozy-game-trend-this-year-was-the-desktop-pet-renaissance)). "Desktop companion" is reported to be an official Steam tag now ([ComicBook](https://comicbook.com/gaming/list/5-best-desktop-companion-games-to-try-now-that-its-a-steam-tag-official-genre/)). The space is crowded.

**The key question: has any pet's home been designed as something the pet physically inhabits and alters?**

- **Yes, in general.** Ropuka's island, the ant farms, Rusty's farm, Desktop Goose's mud, Animal Crossing's worn grass and Little Computer People's house all do it.
- **But in every case I found, the change is driven by one of three things:**
  1. an idle economy (currency and upgrades: Rusty, Ropuka, Tiny Pasture);
  2. the player decorating (Neko Atsume, Bugtopia);
  3. the player's own avatar walking (Animal Crossing).
- I found **none** where the home is also a working remote control, or where the home's changes come from real outside state: what music played, how loud it was, the listening log.
- I found **no** pet that uses a music player's own parts (progress bar, buttons) as terrain.
  - Searched: "desktop pet sits on music player window progress bar rides seek bar pet walks along progress bar": nothing.
  - Searched: "music player with a pet living inside it…": nothing.
  - Searched: "dollhouse cutaway music player app rooms pet lives tiny house widget desktop Spotify": nothing.
- The idle-economy model clashes with Stanza's "no chores" rule (D24). Currency, upgrades and feeding are exactly what that rule forbids.

---

## 3. Music mini players and now-playing widgets: what's been done

### 3.1 Products

| Product | What it is | Source |
|---|---|---|
| Spotify desktop Miniplayer | Since March 2024; built on Document Picture-in-Picture; layout adapts to window shape | [Chrome blog](https://developer.chrome.com/blog/spotify-picture-in-picture), [Spotify community](https://community.spotify.com/t5/Community-Blog/Introducing-the-Spotify-Miniplayer-to-Spotify-Desktop/m-p/5985474) |
| Spotify Android mini player (2021) | Floating, rounded corners, colour taken from the album art | [Android Headlines](https://www.androidheadlines.com/2021/07/spotify-upgrades-its-mini-player-ui-with-modern-look.html) |
| Android Auto player (2026) | Blurred album art behind the controls | [9to5Google](https://9to5google.com/2026/07/02/android-auto-more-widely-rolling-out-updates-for-spotify-and-youtube-music-apps/) |
| Sleeve (macOS) | Desktop art widget; options for art size and corner rounding | [9to5Mac](https://9to5mac.com/2021/07/25/sleeve-mac-app/), [Six Colors](https://sixcolors.com/post/2024/01/now-playing-customizable-mac-music-status-via-sleeve-2/) |
| Tuneful, NepTunes | My searches returned nothing on these | — |
| Silicio | Mac mini player and widget | [App Store](https://apps.apple.com/app/id933627574) |
| Winamp skins | ~65,000 in the Internet Archive collection, browsable via Webamp. Classic skins are bitmaps: `main.bmp`, `numbers.bmp`, `text.bmp`, the last being a bitmap font | [PC Gamer](https://www.pcgamer.com/heres-an-interactive-archive-of-65000-winamp-skins-for-you-to-browse-forever), [Hugi tutorial](https://hugi.scene.org/online/hugi26/hugi%2026%20-%20graphics%20skinning%20sacrat%20winamp%20skinning%20tutorial%20-%202.htm) |
| Rainmeter | Monstercat Visualizer (spectrum bars), SpotiPlayer and others | [GitHub](https://github.com/marcopixel/Monstercat-Visualizer), [DeviantArt](https://www.deviantart.com/cybergen49/art/SpotiPlayer-for-Rainmeter-813654412) |
| Wallpaper Engine | Audio visualizers, including a circular "bars arc"; media integration | [Steam workshop](https://steamcommunity.com/sharedfiles/filedetails/changelog/893418273) |
| Spinny (Windows) | **Turns what Spotify plays into a spinning CD with a 7-segment readout**. Same platform, same source as Stanza | [itch.io](https://labrinth4199.itch.io/spinny) |
| Lofi (dvx) | Spotify mini player desktop app | [GitHub](https://github.com/dvx/lofi) |
| iPod.js (Tanner Villarete) | iPod Classic click wheel in the browser, plays Spotify | [GitHub](https://awesome.ecosyste.ms/projects/github.com%2Ftvillarete%2Fipod-classic-js), [TechRadar](https://techradar.com/news/you-can-relive-the-ipod-glory-days-with-this-spotify-and-apple-music-web-player) |
| Vinyl and cassette widgets | Muwi; Music Player – Vinyl Widget; Cassettes (spinning reels and tape); SoundManager2 cassette demo; Framer "rolling cassette"; Dribbble Walkman and vinyl shots | [Muwi](https://apps.apple.com/app/id1637805242), [Vinyl Widget](https://apps.apple.com/us/app/id1639260168), [Cassettes](https://apps.apple.com/app/id1559678171), [SM2 demo](https://www.schillmania.com/projects/soundmanager2/demo/cassette-tape/more.html), [Framer](https://www.framer.com/marketplace/components/rolling-cassette/), [Dribbble](https://dribbble.com/shots/1888600-Vinyl-Music-Player-Gesture-Based) |
| Teenage Engineering OP-1 | Boots into four-track mode with a "pixelated tape reel animation"; colour-coded encoders; 320×160 AMOLED | [Sound On Sound](https://www.soundonsound.com/reviews/teenage-engineering-op1), [CDM](https://cdm.link/2010/01/17/teenage-engineerings-op-1-instrument...) |
| Nothing | Ndot dot-matrix typeface; Glyph lights pulse with music; Glyph Matrix media-player toys | [Fonts In Use](https://www.fontsinuse.com/typefaces/233367/ndot), [9to5Google](https://9to5google.com/2022/07/19/nothing-phone-music-visualization-mode/), [GlyphMo](https://github.com/anamite/GlyphMo) |
| Playdate | Crank-driven music boxes and instruments: Music Box, Playmaker, Magic Music Box, Hurdy Gurdy, Strummer | [Music Box](https://tizian.itch.io/playdate-music-box), [Playmaker](https://play.date/games/playmaker/), [Hurdy Gurdy](https://lowtekgames.itch.io/hurdy-gurdy-pd) |
| VFD look | moOde web client theme "VFD Peak Mod. 85"; HTML/CSS VFD segment displays with fake scan lines | [diyAudio](https://www.diyaudio.com/community/threads/mymoode-mpd-client.443146/), [hackaday.io](https://hackaday.io/project/192860-primary-buffer-panel-v2/log/240340-vfd-segment-displays-in-htmlcss-for-my-simpit) |
| Hardware now-playing boards | Tidbyt Spotify app (LED matrix); Vestaboard Spotify channel (split-flap); FlipJack (split-flap on Apple TV); DIY split-flap Spotify display; LED-matrix Spotify displays | [Tidbyt forum](https://discuss.tidbyt.com/t/spotify-now-playing-widget/56), [Vestaboard](https://marketplacelistings.vestaboard.com/details/1e98180e-b1d9-4bc8-a693-dc9dd3124350), [FlipJack](https://panurge1119.github.io/flipjack-pages/), [Hackaday](https://hackaday.com/2020/02/11/airport-split-flap-letters-carry-on-as-spotify-display), [Hackster](https://www.hackster.io/news/evan-nishi-s-spotify-display-offers-a-low-res-raspberry-pi-zero-w-powered-look-at-what-s-playing-f0626a090b31) |
| Cozy pixel rooms with music | Magenta Lo-Fi Player (click objects to change the music; repo archived 2026-01-06); Spirit City: Lofi Sessions; Lofi Cozy Room; Muse Corner; a draggable 3D lo-fi room widget | [Magenta](https://magenta.tensorflow.org/lofi-player), [GitHub](https://github.com/magenta/lofi-player), [Spirit City](https://store.steampowered.com/app/2113850/Spirit_City_Lofi_Sessions/), [Lofi Cozy Room](https://store.steampowered.com/app/4621450) |
| Listening history as an object | Receiptify (top tracks as a shop receipt) | [Beebom](https://beebom.com/receiptify-your-top-spotify-tracks) |
| Pixel music-player UI kits | Searched itch.io: almost nothing music-specific, only generic 1-bit and RPG kits | [1-Bit UI](https://piiixl.itch.io/1bit-ui) |

### 3.2 Recurring metaphors (to avoid or subvert)

1. **The disc that turns**: vinyl, CD (Spinny), Sleeve-style art.
2. **The tape that runs**: cassette reels, Walkman, OP-1.
3. **The hardware shell**: iPod wheel, Walkman, Tamagotchi egg, Winamp chrome.
4. **The spectrum**: bars, circular bars arc, VU meter, Glyph pulses, cava. Mostly fed by FFT data that Stanza does not have. Stanza has a 4-level loudness and a beat.
5. **The ring**: circular art plus progress ring.
6. **Art-as-environment**: colour from art, blurred art backdrop.
7. **The board**: split-flap, LED matrix, VFD, segment digits.
8. **The cozy room**: window, rain, cat, plants, lamp.
9. **The receipt / the stat card**: Receiptify, Wrapped.

All nine have shipping examples above.

---

## 4. Underexplored territory that fits the rules

For each: the system's visual rule, a real example, and what I searched to see whether it has been applied to a music player or desktop pet. "Fit" notes are short pointers, not designs.

### 4.1 Segment LCD (Game & Watch)

- **Rule.** Segments only switch on or off; they do not form pixels.
  - Every position of every moving thing is its own pre-drawn segment ([emulation wiki](https://emulation.gametechwiki.com/index.php/Game_%26_Watch); [itch.io dev note](https://itch.io/post/15740705)).
  - Static artwork is printed on the reflector behind the LCD and never changes ([USPTO patent 6496235](https://image-ppubs.uspto.gov/dirsearch-public/print/downloadPdf/6496235)).
  - Lucas Pope's *LCD, Please* (a Game & Watch-style *Papers, Please*, 2023) has "nearly 500 segments" ([dukope devlog](https://dukope.com/devlogs/papers-please/lcdplease); page blocked, search summary only; [NME](https://www.nme.com/news/papers-please-gets-a-game-watch-demake-for-its-10th-anniversary-3481110)).
  - Faint "ghost" unlit segments are a recognised feel that one demake baked into its sprites ([itch.io post 185542](https://itch.io/post/185542) or [12255674](https://itch.io/post/12255674); the search summary didn't say which of the two). That is a commenter and a developer, not a reference work.
  - The original Tamagotchi screen was a 32×16 dot matrix, not segments ([Tamaweb search summary of Tamagotchi wiki](https://tamagotchi.fandom.com/wiki/Tamagotchi_(1996_Pet))).
- **Applied to music players?** Searched "'Game & Watch' style music player OR 'LCD game' now playing desktop widget Spotify". Found only Spinny's 7-segment readout and Winamp's `numbers.bmp` digits. **No Game & Watch-style player.**
- **Applied to desktop pets?** Searched "segmented LCD game UI web desktop app music player 'segment display' design pet game handheld LCD demake": nothing. Tamagotchi-likes use a dot matrix.
- **Fit (pointer only).**
  - Stanza already animates by discrete JS frame swaps under a ~2 changes/s budget, which is literally segment switching.
  - Fixed segments make perches and poses visible as a printed set, every possible place shown faintly.
  - It is the owner's Tamaweb reference taken as a *display rule* rather than a device shell.

### 4.2 Flip-dot / split-flap / LED matrix

- **Rule.** A fixed grid of physical elements that flip, rotate or light. A change is audible and visible as a discrete event.
- **Examples.** A 3,528-disc flip-disc wall ([Tom's Hardware](https://www.tomshardware.com/raspberry-pi/you-can-use-a-raspberry-pi-to-control-this-flip-display), [Kathy Korevec](https://kathykorevec.substack.com/p/the-irresistible-charm-of-flip-discs)).
- **Music player?** Split-flap and LED-matrix **now-playing boards are done** (Vestaboard, FlipJack, Tidbyt, DIY; §3). Flip-dot now-playing: searched "flip-dot display Spotify now playing music project" and found none.
- **Desktop pet?** Searched "'desktop pet' LED matrix OR 'dot matrix' OR 'split-flap' OR 'flip-dot' style on-screen pet app". Physical LED pets exist ([Petduino](https://makezine.com/article/home/fun-games/petduino-diy-tamagotchi/)). **No on-screen pet in a flip-dot or split-flap world.**
- **Caution.** The LED-dot look overlaps with Nothing's dot matrix and Geist Pixel's "Circle/Grid" shapes (§1.2).

### 4.3 Real-state automata: weather house, cuckoo clock

- **Rule.** A figure steps out of a doorway *because a real quantity changed*. In a weather house, catgut or hair shrinks with humidity and swings one figure out and the other in. First described in 1726 ([Wikipedia](https://www.Wikipedia.org/wiki/Weather_house), [German Clocks](https://germanclocksandgifts.com/pages/the-weather-house-how-it-works)).
- **Applied to music or pets?** Searched "'weather house' OR 'cuckoo clock' figures come out driven by data UI widget music app software". Found only:
  - a SUPSI interaction-design student project, a "weather cuckoo clock" with eight birds for eight weather states ([SUPSI](https://maind.supsi.ch/master-interaction-design/de/portfolio/2013-14/cas2/weather-cuckoo-clock));
  - a Raspberry Pi weather house ([GitHub](https://github.com/digitalurban/Weather-House)).
  - **Nothing in music players or desktop pets.**
- **Fit.** It is the folk-art ancestor of Stanza's "nothing pretends" rule: decoration that moves only from a real sensor. Stanza has loudness, beat, play state and the log as its "humidity".

### 4.4 Wear, patina, desire paths

- **Rule.** Use leaves a mark; the object records its own history.
  - HCI's "edit wear and read wear" (Hill, Hollan et al., CHI '92) drew per-line edit and read counts into scrollbars ([AcaWiki](https://acawiki.org/Edit_wear_and_read_wear), [Apparent Wind](https://apparent-wind.com/navigation/wear.html)).
  - Animal Crossing's grass wears per step and regrows slowly ([Thonky](https://thonky.com/animal-crossing-new-leaf/grass-wear)).
  - Minecraft "desire path" mods do the same ([Alive: Desire Paths](https://www.curseforge.com/minecraft/mc-mods/alive-desire-paths)).
- **Music player?** Searched "music player UI wears with use patina listening history shown as physical wear favourite songs worn". Found none, only stats dashboards and research on listening histories ([Baur dissertation](https://edoc.ub.uni-muenchen.de/13799/1/Baur_Dominikus.pdf), [OLO Radio CHI 2018](https://summit.sfu.ca/_flysystem/fedora/2024-11/OloRadio_CHI2018.pdf)).
- **Desktop pet?** None found. Desktop Goose's mud is the nearest, and it is random vandalism, not history.
- **Fit.** B1's local log (plays, skips, repeats, favourites) is exactly the "use" that could wear the home. It is real state with no chores attached.

### 4.5 Toy theatre (paper theatre)

- **Rule.**
  - A proscenium front.
  - Scenery "wings" slotted into paired rails.
  - Cut-out actors on tin or wire slides pushed along grooves in the stage floor.
  - A c.1950 Pollock's kit lists 7 wire slides ([Folger](https://catalog.folger.edu/record/195193), [Craftsmanship](https://craftsmanship.net/?p=30851), [Wikipedia](https://Www.Wikipedia.org/wiki/Toy_theatre)).
- **Music player or pet?** Searched "toy theater paper theatre style app interface characters on slides music player OR desktop widget". Found only theatre-cue and puppet apps. **No player or pet.**
- **Fit.** Perches become literal grooves and slots, a fixed set of tracks, which matches the declared-perch model in §4c.

### 4.6 Cutaway / cross-section

- **Rule.** A building shown with its front wall removed, as stacked rooms in side view.
- **Examples.** Little Computer People's "house on a disk" (1985). Fallout Shelter, which one review files under the "ant farm simulation genre" ([CIO](https://cio.de/a/fallout-shelter-stays-true-to-fallout-s-spirit-but-the-gameplay-is-too-slow,3231015)). Tiny Tower.
- **Music player or pet?** Searched "dollhouse cutaway music player app rooms pet lives tiny house widget desktop Spotify": nothing. The cozy *isometric* room is done (§3: Lo-Fi Player, Spirit City). The *side-view cutaway* as a remote control is not.

### 4.7 Counted thread (cross-stitch) and mosaic

- **Rule.** Wikipedia's pixel-art article names counted-thread embroidery, mosaic and beadwork as non-digital ancestors of pixel art. They share the one-cell-one-colour grid ([Wikipedia](https://Www.Wikipedia.org/wiki/Pixel_Art)). Stitchers map one pixel to one stitch ([Make:](https://makezine.com/article/craft/how_to_make_video_game_cross_s/)).
- **Music player?** Searched "cross-stitch OR embroidery style music player app interface stitched". Found only stitch-pattern apps. **None.**
- **Pet?** Searched "cross-stitch embroidery pixel aesthetic video game UI stitched grid art style". Fan cross-stitch of game sprites exists; **no UI language** found.
- **Mosaic:** not searched specifically.
- **Caution (my opinion).** It risks reading as craft-kitsch.

### 4.8 Music box / pin barrel

- **Rule.** The tune is pins on a rotating cylinder plucking a comb. The position on the cylinder *is* the position in the tune.
- **Examples.** A Three.js mechanical music box that plays from real pin positions ([three.js forum](https://discourse.threejs.org/t/mechanical-musicbox-simulater-super-detailed-with-swappable-cylinders/94999)). Playdate crank music boxes (§3).
- **Music player?** Searched "music box pin cylinder comb progress UI web player…". **No player that shows a real track's progress this way.** It is a known *instrument* metaphor on Playdate, so it is partly worked.

### 4.9 Pinball playfield

- **Rule.** A tilted field of fixed targets, lanes and lights, where the ball's path is physical.
- **Music?** One physical art piece, "The Factory" (NYU ITP): a refurbished pinball machine whose controls change songs when no game is running ([ITP](https://itp.nyu.edu/shows/winter2010/?p=144)). A patent covers a pinball machine that plays user-supplied music ([USPTO](https://image-ppubs.uspto.gov/dirsearch-public/print/downloadPdf/10463950)).
- **On-screen player or pet?** Searched "pinball playfield as user interface music player pinball themed media player": none.
- **Caution.** Stanza's art-overlap rule limits where things can sit.

### 4.10 Terrarium, ant farm, aquarium, snow globe

- **Terrarium, ant farm.** Done as desktop idlers (§2): Monstarium, Bugtopia, ANT, Desktop Ant Farm Simulator.
- **Audio aquariums.** Exist as visualizers and a speaker tank ([kottke 2008](https://kottke.org/08/12/audio-aquariums), [Aqueon JukeBox](https://reefbuilders.com/2016/07/19/aqueon-jukebox-5-aquarium)).
- **Searched** "desktop aquarium OR terrarium reacts to music playing loudness creatures respond to system audio": **no desktop terrarium whose inhabitants respond to the system's music**.
- **Snow globe.** Searched "'snow globe' music player widget app desktop": holiday apps only (shake the globe, pick carols, e.g. [Snowglobe.FM](https://www.udiscovermusic.com/?p=2146183)). No player or pet.

### 4.11 Falling sand

- **Rule.** A cellular automaton; each grain falls or slides.
- **Music?** Searched "falling sand simulation music reactive visualizer pixels sand piles up with song". Found only the reverse, sand making sound: The Powder Toy sonified at NIME 2024 ([NIME](https://nime.org/proc_music/nime2024_music_9/)). **Music driving sand: none.**
- **Caution (rough estimate).** A grain-level simulation likely breaks the ~2 visible changes/s budget unless it is coarse and event-driven.

### 4.12 Textile accumulation (weaving, knitting)

- **Rule.** Rows accrue over time; the cloth *is* the record.
- **Music?** Searched "listening history visualized as weaving OR knitting OR textile pattern music data art Spotify scarf". Found only NeuroKnitting, a scarf knitted from *brainwaves* recorded while listening to Bach ([Make:](https://makezine.com/article/craft/neuro-knitting/)). **Nothing from a listening log.**

### 4.13 Lite-Brite and Polly Pocket

- **Lite-Brite** (1967): a hexagonal peg grid of 1,735 holes; translucent pegs light a picture ([museumofplay](https://www.museumofplay.org/blog/art-and-creativity-with-lite-brite/), [Wikipedia](https://en.wikipedia.org/wiki/Lite-Brite)).
- **Polly Pocket** (1989): a compact case that opens into a whole dollhouse with sub-inch figures ([Wikipedia](https://en.wikipedia.org/wiki/Polly_Pocket)). Relevant to "a home folded into a small rectangle".
- **Not searched specifically** for music players or pets.

### 4.14 Already worked (don't treat as fresh)

- Isometric cozy rooms (§3)
- ASCII terminal pets (§2)
- Plants that grow with listening (spotiPhyte)
- Listening receipts (Receiptify)
- VFD themes (moOde)
- LED-matrix and split-flap now-playing boards

---

## 5. Pixel-art craft at this scale

### 5.1 Palettes

- **PICO-8**: 16 colours on screen, one 4-bit value per pixel, plus a hidden second 16 ([PICO-8 wiki](https://pico-8.fandom.com/wiki/Palette?oldid=2989)).
- **DawnBringer DB16**: won PixelJoint's 2015 16-colour palette competition. DB16 and DB32 ship as Aseprite presets ([Lospec DB32](https://lospec.com/palette-list/dawnbringer-32), [GitHub](https://github-redirect.dependabot.com/geoffb/dawnbringer-palettes)).
- **Endesga 32**: ~182k Lospec downloads, a common itch.io asset-pack tag ([Lospec](https://lospec.com/palette-list/tag/endesga), [itch.io tag](https://itch.io/game-assets/newest/tag-endesga-32)).
- **Hybrids**: a palette blending DB32, Endesga 32, Zughy 32 and SoftMilk 32 exists ([Lospec hybrid](https://lospec.com/palette-list/tag/hybrid)).
- **Why they work.** I found **no source** giving their design rationale. A Lexaloffle forum user built 16 colour ramps from PICO-8 colours, one per base colour, as a shading reference ([Lexaloffle](https://lexaloffle.com/bbs/?pid=20839)).
- **Reading (inference, not sourced).** These palettes are the defaults of the pixel scene and of asset packs. Used unchanged, they read as "asset pack", the pixel version of Inter. Stanza's pet palettes are already its own (COMPANION.md), and the home's palette should come from the pet's, not from Lospec.

### 5.2 Dithering

- Sources agree: avoid it at ≤16×16, on faces, outlines and UI elements; it reads as noise or unwanted texture at small sizes; keep it for large surfaces ([Pixel Parmesan](https://pixelparmesan.com/dithering-for-pixel-artists), [pixnote](https://pixnote.net/en/learn/dithering), [Divoom blog](https://divoom.com/blogs/setup-ideas/pixel-art-dithering-when-to-use-and-stop)).
- Stanza's sprites are 16×16, so dithering on the pet is out. A dither used as a gradient substitute would also break the no-gradients rule in spirit (my reading).

### 5.3 How strong pixel games handle their environment and chrome

- **Papers, Please (Lucas Pope).**
  - The UI *is* a desk; you drag passports and the rulebook around it ([Game Developer](https://www.gamedeveloper.com/design/designing-the-bleak-genius-of-i-papers-please-i-)).
  - The "clunky" interface was deliberate, inspired by HyperCard (Wikipedia via search: [mirror](https://wiki.krisyotam.com/content/wikipedia_en_all_nopic_2026-03/Papers_Please)).
- **Unpacking (Witch Beam).**
  - Creative director Wren Brier greyboxed every room in Aseprite and "drew in grids where items could be placed on the floor, on shelves, inside cupboards".
  - She said art, level design and narrative "felt impossible to separate" ([Game Developer](https://gamedeveloper.com/design/intimacy-from-the-inanimate-in-house-moving-puzzler-unpacking)).
  - The lead pixel artist says it all began with one mug ([eugames](https://eugames.pages.dev/posts/how-unpacking-s-art-combines-beauty-with-clarity)).
  - **What makes it feel alive:** the objects *are* the story, and placement slots are designed into the room.
- **Animal Well (Billy Basso).**
  - He built his own engine because engine lighting's "smooth gradients" clash with pixel art.
  - A fluid sim runs on a layer he "can draw sprites into".
  - "Moving a character's eye up or down one pixel can completely change their personality" ([Game Developer](https://gamedeveloper.com/art/creature-feature-the-surreal-pixel-art-and-animation-of-animal-well), [Nintendo Life](https://www.nintendolife.com/features/i-avoided-almost-all-the-existing-tropes-peeling-back-the-layers-of-animal-well)).
  - **What makes it feel alive:** a real simulation under primitive pixels, so things move because something causes them to. That is "nothing pretends" in game form.
- **A Short Hike (Adam Robinson-Yu).**
  - Started from "a small fall forest diorama that used as few pixels as possible" ([Nintendo Everything](https://nintendoeverything.com/?p=682309)).
  - Palette sampled from photos of the Canadian Shield in autumn; no anti-aliasing (Wikipedia via search: [mirror](https://wiki.krisyotam.com/content/wikipedia_en_all_nopic_2026-03/A_Short_Hike)).
- **Loop Hero.**
  - "Your once-blank world becomes a strangely beautiful pixel-art portrait" as you place cards ([PC Gamer](https://pcgamer.com/best-design-2021-loop-hero)): the environment accumulates from play.
  - Its UI was criticised as weaker than its art ([Impulse Gamer](https://www.impulsegamer.com/?p=158683)).
- **Balatro (LocalThunk).**
  - Drawn with a mouse in Aseprite, under self-imposed rules on "colour palette, art resolution, UI standardization" ([interview](https://xboxera.com/2024/03/09/there-is-a-lot-more-design-to-explore-within-balatro)).
  - Its CRT shader is foundational (secondary sources only). Shader effects are banned in Stanza.
- **Eastward (Pixpil).**
  - Custom engine; lighting with hand-painted bump maps; painterly environments against flatter characters ([Game Developer](https://www.gamedeveloper.com/art/eastward-s-creators-share-insights-on-making-pixel-art-adventures), [inkl](https://www.inkl.com/news/how-art-lays-the-foundations-for-indie-games)).
  - Lighting is off-limits here (no glows).
- **Not researched:** Celeste and Signalis. No sources gathered, so no claims.
- **Common thread (my synthesis of the above).** Places for things are designed in from the start (Unpacking's grids, Game & Watch's segments, Neko Atsume's slots), and the environment carries history (Loop Hero, Animal Crossing).

---

## 6. Typography for real data in any script

| Font | Sizes | Coverage | Licence | Source |
|---|---|---|---|---|
| **Fusion Pixel** (TakWolf) | 8, 10, 12 px; monospaced and proportional (the README recommends proportional) | Pan-Latin and pan-CJK, with zh-Hans, zh-Hant, zh-HK, zh-TW, ja and ko variants. Merged from Ark Pixel, Misaki, MisekiBitmap, BoutiqueBitmap 7×7 and 9×9, Cubic 11 and Galmuri. The README doesn't mention Cyrillic or Greek | **OFL-1.1**; build tools MIT. Components are all OFL; Misaki is "unlicensed-type, OFL-compatible" | **[fetched]** [README](https://raw.githubusercontent.com/TakWolf/fusion-pixel-font/master/README.md); [Fontsource](https://fontsource.org/fonts/fusion-pixel-10px-proportional-tc/about) |
| **Ark Pixel** (TakWolf) | 10, 12, 16 px; line heights 16, 18, 24 | Pan-CJK. Its own README points to Fusion Pixel for 8–12 px and Unifont for 16 px "as a temporary transitional alternative" | **OFL-1.1**, "Ark Pixel" a reserved name | [README mirror](https://cdn.jsdelivr.net/gh/takwolf/ark-pixel-font@master/README.md) (blocked here, search summary only), [AUR](https://aur.archlinux.org/packages/ark-pixel-font) |
| **GNU Unifont** | Bitmap; Ark's README recommends it for 16 px | The whole Basic Multilingual Plane, plus parts of the Supplementary plane ("upper") | **OFL-1.1 or GPL-2.0+ with font exception**, since 13.0.04 | [unifoundry](https://www.unifoundry.com/unifont), [Wikiwand](https://wikiwand.com/en/GNU_Unifont) |
| **Galmuri** (quiple) | 15, 12, 10, 8 px (Galmuri14/11/9/7) | Hangul, Kana, 6,355 JIS X 0208 kanji. "Inspired by the font design from Nintendo DS" | **OFL** (licence file OFL.md) | **[fetched]** [README](https://raw.githubusercontent.com/quiple/galmuri/main/README.md) |
| **Cubic 11** (ACh-K) | Derived from M+ gothic 12r | Traditional Chinese (Big5 level-1 etc.), GB 2312 level-1, Bopomofo. No Japanese, Korean or Latin sets | **OFL-1.1** per its README. SourceForge's licence field says MIT, which conflicts; the README is authoritative | **[fetched]** [README](https://raw.githubusercontent.com/ACh-K/Cubic-11/main/README.md), [SourceForge](https://sourceforge.net/mirror/cubic-11/profile) |
| **DotGothic16** (Fontworks) | 16 px dot gothic | Japanese | **OFL**, on Google Fonts | [GitHub](https://github.com/enomws/DotGothic16), [Fontsource](https://fontsource.org/fonts/dotgothic16/about) |
| **Zpix** (SolidZORO) | 12 px (11 + 1) | CJK | **Not usable as-is.** Free for personal and education use; commercial is USD 1,000 per product; modification, conversion and splitting are prohibited, which rules out subsetting | [GitHub](https://www.github.com/SolidZORO/zpix-pixel-font) |
| **Geist Pixel** (Vercel, Feb 2026) | Display; 5 shapes | Latin-focused (second-hand: ~480 glyphs) | OFL | [Vercel](https://vercel.com/blog/introducing-geist-pixel). A trend risk (§1.2) |

**Legibility evidence.**

- 12×12 is "barely legible, possibly illegible for some characters" for CJK ([embedded.fm](https://embedded.fm/blog/2016/8/25/internationalization-and-cats-displaying-asian-languages)).
- A pixel-font author says 9×9 is "not an adequate size for most CJK glyphs" ([itch.io devlog](https://burpyfresh.itch.io/plain-pixel/devlog/924273/plain-pixel-v-0002-thai-georgian-cjk-start)).
- A Game Boy font creator advises kana over complex kanji where possible ([itch.io](https://edo999.itch.io/condensed-fonts/devlog/450051/new-japanese-pixel-font-available)).

**How games handle it.**

- One indie localisation used PixelMplus for Japanese and WenQuanYi Bitmap Song for Chinese and Korean, beside a Latin pixel font ([Curious Fishing devlog](https://rhythmlynx.itch.io/curious-fishing/devlog/457088/12-localizing-a-low-resolution-pixel-art-game)).
- Stardew Valley uses bitmap `.fnt` fonts per language ([wiki](https://stardewvalleywiki.com:443/Modding:Custom_languages)).
  - In 1.6 it swapped Chinese to a smoother font.
  - Players protested ("this is a pixel game, we don't need a 'smooth' font").
  - 1.6.6 restored the pixel font and made the new one an option ([forum](https://forums.stardewvalley.net/threads/please-listen-to-the-voice-of-simplified-chinese-players-revert-the-chinese-font-and-translation.29479)).
  - Evidence that CJK players value a good pixel face. Critics of the old one also called it "blocky … warped strokes".

**What this means for Stanza (rough estimates, labelled).**

- **A pixel face for titles is viable with OFL fonts:** Fusion Pixel 12 px or Ark Pixel 12/16 px, with a system-font fallback.
  - Fusion's README doesn't list Cyrillic, Greek, Thai, Arabic, Devanagari or emoji. Emoji coverage in any of these fonts is unknown: not researched.
- **Grid tension (rough estimate).** The pet's art pixel is 2 CSS px at 100% scaling.
  - Drawn on that grid, a 12-px CJK font becomes 24 CSS px per glyph. A 404-px-wide window (T1's width, PLAN §4b) fits about 15–16 full-width characters per line before padding.
  - Drawn at 1 CSS px per font pixel, the text sits on a finer grid than everything else.
  - The home round has to pick one, and it is one of the decisions §4c leaves open (system font plainly vs pixel face).

---

## 7. Handoff to the idea agent

### (a) SATURATED: kill on sight

1. **Spinning disc**: vinyl, turntable, CD. Spinny already does a Spotify CD + 7-seg on Windows.
2. **Cassette reels / Walkman / OP-1 tape.** Stanza's cassette *species* is shipped; don't build the *home* on tape.
3. **iPod wheel, Winamp chrome, any device-shell pastiche** (65k Winamp skins); the Tamagotchi egg (owner already excluded it).
4. **Spectrum bars, circular bars, VU meters, glyph pulses.** Also false to Stanza's data: it has 4 loudness levels and a beat, not a spectrum.
5. **Circular art + progress ring; art-tinted or blurred-art backdrops** (stock components, Spotify, Android Auto).
6. **The cozy lo-fi pixel room** (window, rain, cat, lamp): Lo-Fi Player, Spirit City, Lofi Cozy Room, Muse Corner. Keep the owner's *mood* and *touch-changes-music*, not the stock room.
7. **Now-playing as a board**: LED matrix, split-flap, Vestaboard, VFD theme, green LCD with scan lines.
8. **Teenage Engineering toy-chic; Nothing dot-matrix + red** (sold as a shadcn design system).
9. **ASCII or terminal creature** (Claude `/buddy`, codecritter): the 2026 AI-tool pet.
10. **Bottom-strip desktop idler with currency and upgrades** (Rusty, Tiny Pasture, Ropuka, Monstarium). Saturated, and the economy breaks "no chores".
11. **"The pet dances to whatever plays"** on its own (Beat Pet, DiscoCat, Houndour, Moeko-chan).
12. **Listening receipt / stat card**; **plant grows with listening** (spotiPhyte).
13. **Pixel font on a dark card with one accent** (Geist Pixel era). Pixel as a skin over the T1 template.
14. **Default Lospec palettes unchanged** (PICO-8, DB32, Endesga 32: the asset-pack look). Dithered "gradients".

### (b) UNWORKED territories (searches in §4)

1. **Segment-LCD grammar** (Game & Watch, not Tamagotchi): every perch and pose a fixed, faintly visible segment; changes are segments switching. No music player or pet found.
2. **Wear / desire paths from the listening log** (computational wear, CHI '92; Animal Crossing grass). No music player or pet shows listening as wear.
3. **Real-state automata** (weather house, cuckoo clock): figures appear in doorways because a measured quantity changed. Only weather prototypes found.
4. **Toy-theatre stage**: proscenium, slotted wings, actors on grooves and slides. None found.
5. **Side-view cutaway house as the remote** (Little Computer People, "ant farm" view). Isometric cozy rooms are done; the cutaway remote is not.
6. **Counted-thread / mosaic grid as the language.** None found. Risk: kitsch.
7. **Accumulating record**: rows woven per listen, music-box pins as real progress. Partly worked (Playdate music boxes as instruments; NeuroKnitting from brainwaves).
8. **Flip-dot / split-flap as the pet's world**, not as now-playing text. No on-screen pet found.
9. **Pinball playfield; music-driven falling sand.** None found on screen. Watch the art-overlap rule and the CPU budget.
10. **Pet uses the player's own parts as terrain** (progress bar, buttons). Searched; none found. Already Stanza's B3 plan.

**Not searched specifically:** Lite-Brite, Polly Pocket, mosaic.

### (c) What Vyx should avoid, mapped to the current player

| Avoid | In typical.png / idle.png | Source |
|---|---|---|
| Tinted near-black card | `#0b0b0d` | Anthropic skill |
| One vermilion or terracotta accent | `#c1432e` ring, slider, badge | Anthropic skill; Chayka |
| Cream text | `#f2f0ea` title | Anthropic skill |
| Serif display title | Georgia bold | Anthropic skill; refero |
| Mono for small labels | Courier New artist, album, time | Anthropic skill |
| OS-default fonts | Georgia, Courier New | Anthropic skill |
| Big radius + soft drop shadows; one radius everywhere | 24px card, 20px panel | Anthropic skill; refero; also banned by the bar |
| Pills and round buttons everywhere | control bar, play button, slider thumb | Laith |
| Circular art in a conic ring | art + ring | stock components |
| Everything centred | whole column, idle text | Laith |
| Fade-and-slide-up stagger; iris-in | title, artist, art | Anthropic skill; also CSS animation, against the CPU rule |
| Tracked mono badge in a hairline box | Spotify badge | Anthropic skill |
| Gradient placeholder | no-art disc | Anthropic skill; banned by the bar |
| Decorative rotated "collage" text | CSS (not visible in the shot) | the owner's own complaint |
| Dead empty state: one line in a void | idle.png | Laith |
| **Next-step traps:** pixel font on a dark card; LCD-green + scan lines; TE orange-grey; Nothing dot-matrix + red; stock lo-fi room; unchanged Lospec palette | — | §1.2, §3 |
