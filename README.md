<img src="web/assets/wordmark.svg" alt="cluewise" width="242">

# cluewise · Beppu Hackathon

cluewise checks a post and gives readers a place to discuss the evidence. Open the flag to see the original claim, explanation and sources.

## Run the prototype

Download the source and open a terminal in the project folder. With Node.js 24 installed, run the following command to build the browser previews. The build uses only Node’s built-in modules.

```sh
npm run build
```

Open a file from the generated `build` folder in Chrome.

| File | Preview |
| --- | --- |
| `cluewise Paired Demo.html` | One self-contained recording file with the mobile app and extension, starting on the X chart |
| `Show Education.html` | Teacher and student working on the same debate |
| `Show both.html` | Mobile reader and Chrome extension side by side |
| `Show cluewise.html` | Public debates with an option to bring arguments into class |

These examples use fictional posts and prepared fact-checks. You can run them offline without an API key. To run the local server with SQLite, use `npm start` and visit [cluewise Education](http://127.0.0.1:47321/education-demo.html). The live OpenAI integration is optional.

## Share the demo

For a recording, open `build/cluewise Paired Demo.html` in Chrome. Its two feeds, images and prepared checks travel in a single file. The recording copy focuses on public debates. Use the complete site for Education.

Run `npm run build:site` to regenerate both that file and the complete static website in `sites/cluewise/dist`. Publish only the contents of `dist` to a static HTTPS host, with `index.html` at the root. On macOS you can make a fresh upload ZIP from the project folder with the following command.

```sh
(cd sites/cluewise/dist && COPYFILE_DISABLE=1 zip -qrX ../../../build/cluewise-web.zip . -x '*.DS_Store')
```

The hosted preview uses fictional examples and prepared checks. Try the X red flag and **View evidence**, then the second Instagram post for **Opinion** and **cluewise Debate**. New classroom activity stays in the browser. This edition does not share a classroom between devices or run live checks. Keep the server, keys, and database outside the upload.

## Try cluewise Education

**Double-click `build/Show Education.html`** to put the teacher and student side by side. On a small screen, switch between **Teacher** and **Student**. For one perspective at a time, open `build/Education/education.html`. Keep the `build` folder together. These files work without Node, an API key or an internet connection. Following a source link requires internet access.

Professor Tanaka teaches **Media Literacy and Critical Thinking** to 32 fictional students at Ritsumeikan Asia Pacific University in Beppu. The class, work and grades are illustrative. cluewise has no university affiliation. The five assignments cover an election chart, a view of Mount Fuji from Beppu, a Messi fan’s ranking, the Moon’s rotation and a vitamin C comparison.

Use **Lesson** for the current activity, **Assignments** to choose another, and **Plans** to compare subscriptions. **Back to classroom** returns to the same place. The teacher starts the activity. Both panes then show the selected assignment.

### Present the classroom in three steps

1. Choose **Start lesson**. As Mei, read the Night Desk post. Select **Use sample**, then **Lock first take**. The teacher sees Mei’s response and 19 completed submissions.
2. Compare **cluewise** and **My class**. Select **Use sample** to try a cited argument. **Post to class** saves the argument as a source note too. **Keep private** keeps it out of the discussion.
3. Choose **Use sample** and **Submit & reveal**. Mei calls the chart misleading. cluewise calls the deletion claim false. The teacher sees 20 submissions and can compare the responses before and after debate. **Plans** shows the free trial and Classroom plan with simulated upgrades.

Open **Demo settings** using the sliders at the top right. Choose **All tools** for classrooms, the full assignment editor, five-stage activities, analytics and grading. In the single-role view use the profile menu and choose **All tools**. **Reset demo data** replaces all classroom changes with fresh examples and deadlines. Use it only if you can discard the current work.

### Turn a cluewise debate into an assignment

Select **Change debate** on the opening screen or **New assignment** in **Assignments** to start with one of 17 active discussions. Or choose **Use in class** in a public cluewise debate to include posted replies from the current session. Check the arguments you want to share and choose **Assign debate**. The short lesson is due in seven days, requires one source and reveals the assessment after a final answer.

Public cluewise arguments, votes, citations and requests for sources become visible after the first take. Choose **Respond in class** to quote an argument in a private class discussion. Public reactions never count towards student participation.

In **All tools**, choose **Create classroom** as the teacher and copy its code. In the student pane, open **Classrooms** and enter the code. Use **Create assignment** for custom material or different deadlines and reveal rules.

For your own material, paste a public HTTPS URL and its text, write a claim, or attach a PNG or JPEG up to 2 MB with a description. cluewise does not fetch the URL. Set the minimum number of sources, deadline, discussion option and reveal timing. Check **Student preview**, then save a draft or publish. Students need a final submission to see the reference. If you choose **When the assignment closes**, use **Close assignment** to release it.

### Run Education locally

Use **Node 24** and run `npm start` from the project folder. Open [Education](http://127.0.0.1:47321/education.html) or [the paired demo](http://127.0.0.1:47321/education-demo.html). The server saves classroom work in `.sift-education.sqlite` in the project root. The packaged HTML keeps a separate copy in browser storage. If storage is unavailable or full, changes may last only until you close or reload the page. The two modes do not sync.

Use only fictional student information. Anyone with access to this demo can choose the teacher role. Invite links are for the local demo, and the offline files contain the prepared answers. Keep the server and database private.

The server works without a key. With live checks enabled, teachers can confirm that a post is public and send its text to OpenAI for a draft assessment. The optional feedback assistant sends a standard skill phrase chosen locally. Education keeps screenshots, student writing, grades and classroom discussions out of these AI requests. Review suggestions before sharing them. Live requests can incur API costs.

## Try a paired debate

Open **cluewise (`build/Show cluewise.html`)** in Chrome. The phone opens on **Viral debates** with 17 active discussions. Choose **Sports**, **Politics**, **Technology**, **News**, **Science**, **Travel** or **Lifestyle**. Some posts appear under two topics. **All** restores the full topic list. On desktop you can combine a topic with a platform and sort by most replies or latest reply.

Try **Sports** to compare Messi rankings, video reviews and track racing. Open **Instagram**, **X (Twitter)**, **Reddit** or **YouTube** to see a sample feed. The back arrow returns to the same topic. The desktop tabs work independently. A purple outline and **Active debate** appear once a post has at least three cluewise comments, including replies.

- Tap **cluewise Debate** on a post or **Join debate** in cluewise. **Open debate** above the previews opens a discussion in both panes. `build/Show debate.html` starts with both panels open.
- Feed badges appear only for **False claim** and **Opinion**. A supported post still has a debate. Open **View evidence** in the discussion to see the assessment and its sources. Private reply checks and classroom reveals still show the full range of assessments.
- Choose **Reply** or **Try an example**. Optionally select **Add source** and paste an HTTPS link. Tap the purple up arrow in the composer to post. The other pane receives the submitted text and link. **With sources** shows comments that include a writer’s citation. cluewise does not automatically inspect or endorse these links.
- Green and red arrows show separate upvote and downvote counts for each comment. Each participant gets one vote and can switch sides. **Ask for source** counts distinct requests. Select the same action again to undo it. The two panes are separate demo participants. The starting votes and request counts are illustrative.
- Replies appear without verdicts. **Check claim** shows a private assessment for that reader. Offline, prepared replies have sample checks and other wording remains unverified. In the connected reader, an on-demand check of new text sends the comment, discussion topic and parent text to the OpenAI service. Use only public information.
- Reloading clears the public debate session. Saved Education assignments keep their own copies. Nothing is published to the social networks.

## Show it in 60 seconds

1. Open **Instagram (`build/Show both.html`)** or **X (`build/Show X.html`)** for side-by-side mobile and extension previews. The Instagram, X and cluewise tabs switch the desktop pane while the phone keeps its place. Use **`build/cluewise Demo.html`** for the standalone preview or **`build/cluewise.app`** for the Mac reader. The sample feeds work offline without a key or account.
2. Play the 16-second fictional **nightdesk.clips** bulletin. It shows how 200 uncounted ballots can reverse a lead without removing a vote. Tap **False claim**, then **View evidence** for the election guidance and **Why it divides**. The next post asks who the best soccer player is. Open the yellow **Opinion** badge to debate the ranking. Scroll to the travel post. The picture puts [Mount Fuji](https://www.japan.travel/en/sports/hiking/courses/mt-fuji/) beside [Beppu](https://www.japan.travel/en/spot/ma_213/). Open the two sources and compare the locations.
3. Switch to **X (`build/Show X.html`)**. Night Desk uses the same fictional count to claim that votes disappeared. Tap **Show full count** below the chart. Candidate A gained 40 votes while their share fell from 52% to 46.7%. Select **Why it divides** for the framing and sources.
4. Use the arrow next to **cluewise demo** to return to the dashboard, then select **YouTube**. Open the [Moon example](https://science.nasa.gov/moon/facts/) to compare a supported claim with the flagged posts.
5. In the **extension preview (`build/cluewise Extension/preview.html`)**, scroll and pause on each post. Compare a yellow opinion label with the debate button on a supported post. Toggle **cluewise demo** off and on. Tap **Browse live** to switch to the real site. The mockups use fictional posts and never request a login.

The examples have fictional accounts, [sample artwork](IMAGES.md) and prepared assessments. The offline previews never consume credits. The HTML demo alone cannot add overlays to external sites. Use the installed extension or native reader for that.

## Enable live checks

**On macOS with Xcode installed**, double-click [Start cluewise.command](Start%20cluewise.command). If no key is configured, it asks for one in a hidden Terminal prompt. The prompt keeps the key for that run only. Press Return with no key for the offline app. Keep Terminal open during a live demo and press Control-C there to stop the server.

**From Terminal**, use Node 24 for the full project, including SQLite for Education. The server has no runtime npm dependencies. Create a [server API key](https://platform.openai.com/api-keys) and put it in the project’s private `.env` file on one line starting with `OPENAI_API_KEY=`. Use [the template](.env.example) only as a guide. Leave `.env.example` empty of credentials. Never paste a key into a post, chat, extension, app, Xcode project, or screenshot.

```sh
npm start
```

Open [the local interface](http://127.0.0.1:47321/) or the Mac app. In Settings, **Key configured** means the server found a key. It does not validate account access. To verify a full live round trip, use **Check** with “The Moon never rotates.” Open the returned sources. This uses paid API credits. The server must be restarted after edits to `.env`.

## Use the app

In **Browse**, open Instagram, YouTube, X or BBC News. The native reader shows the actual site with cluewise badges. Sign in only on the platform’s own page. The house returns to cluewise and the compass opens the external browser. The app cannot draw over other installed apps.

- The Mac app opens at phone width. To build and sign it locally, run `./native/build-mac.sh`.
- For iPhone, open [Sift.xcodeproj](native/Sift.xcodeproj) in Xcode. See [iPhone setup](native/README.md) for simulator, device signing, and a private HTTPS relay. A physical phone’s loopback address points to that phone.
- [Google restricts embedded authorization](https://developers.google.com/identity/protocols/oauth2/policies#secure-browsers). For signed-in YouTube, use the extension. WebKit and Chrome keep separate sessions. Some sites may reject embedded logins or show a different page.

## Install the Chrome extension

1. Go to `chrome://extensions`, switch on **Developer mode**, choose **Load unpacked**, then select the **`build/cluewise Extension`** folder. [Chrome’s installation guide](https://developer.chrome.com/docs/extensions/get-started/tutorial/hello-world#load-unpacked) illustrates the steps.
2. Pin cluewise, open its popup, and choose **Instagram demo** or **X demo** for an offline run. The popup’s **Instagram**, **YouTube** and **X** buttons open narrow Chrome windows with your regular browser session.
3. Start the local service for live checks. Reload any tabs already open before installation. Pause on a visible post, then click its badge. The extension also recognizes X and selected news sites including BBC, NHK, Reuters, AP and The Japan Times.
4. Use **Auto-scan** to pause the extension and **Include media** to opt into a single readable image or frame. Controls in the native app apply separately. The **cluewise demo** switch affects sample content only.

## What gets checked

- The [extractor](extension/extract.js) reads up to 3,000 characters of a caption, video title, or news article, plus any recognized AI disclosure. It skips known message and sign-in paths, editors and visibly protected posts. Website layouts change and private posts may have no visible marker. Use public content only. Sign out before sharing a device.
- Auto-scan starts enabled. After a post stays on screen, the app or extension sends its text to your local service. The service sends it to OpenAI, which can search the web. Media sharing starts off. When enabled, a permitted thumbnail or one frame can be sent. Browser restrictions can prevent capture. cluewise cannot review an entire video or audio track.
- The [analysis service](server/analysis.mjs) uses the [OpenAI Responses API with web search](https://developers.openai.com/api/docs/guides/tools-web-search/). The default is `gpt-5.4-mini`. Set `OPENAI_MODEL` only to a model supporting image input, structured outputs and web search. The model checks one central claim against selected government, science, media and fact-checking sources, including Japanese sources. Returned evidence links must be HTTPS, on approved domains, and present in tool sources or native citations. Without qualifying evidence, factual claims stay **Unverified**. A matching URL alone cannot guarantee a correct interpretation.
- The single-user server listens on `127.0.0.1:47321`. It caches live checks in memory for two minutes and caps new checks at 12 per minute and 60 per hour across clients. Education saves classroom data separately in SQLite. Actual costs depend on API usage. Pausing stops new scans. Already submitted checks can finish. The service requests `store: false`. Your provider’s data terms still apply.
- Keep the service on loopback. If you set `SIFT_TOKEN` for a private device relay, the server requires that bearer token on every API request. The local browser and extension cannot authenticate in relay mode. Unset the token and restart for the ordinary local setup.

## Develop and verify

```sh
npm test                   # server, evidence rules, offline classroom and Education permissions
npm run build              # offline demos, Education and unpacked extension
npm run build:education    # rebuild just the classroom files
npm install                # optional jsdom dev dependency for the next command
npm run test:ui            # browser simulations, including teacher, student and paired workflows
./native/build-mac.sh      # rebuild the app with the newest UI and overlay
```

Both Education modes share the [classroom rules](server/edu-core.cjs) and [fictional class data](server/edu-seed.mjs). After editing the Education UI or rules, rebuild the packaged files. To see changes to the starting data in an existing demo, reset that copy of the classroom. The [paired walkthrough test](tests/edu-pair.cjs) checks that the teacher’s submission count updates as Mei works.

Open [tests/extract.html](tests/extract.html) for browser fixture tests including canvas capture. [Native verification](native/README.md) covers request boundaries and the unsigned iPhone build. Before presenting, test live sites with the actual accounts, network and API quota you plan to use. Keep the offline demo available.
