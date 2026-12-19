import { readFileSync } from 'node:fs'
import { runInNewContext } from 'node:vm'

// Only evaluate our bundled, versioned sample data. Nothing submitted by a user
// enters this context. Each classroom reset gets independent copies of the posts.
const feed = ['posts.js', 'debate-common.js', 'debate-check.js']
  .map(file => readFileSync(new URL('../web/' + file, import.meta.url), 'utf8'))
  .join('\n;\n')
const { posts, DebateChecks } = runInNewContext(feed + '\n;({posts, DebateChecks})', Object.create(null))
// Match the public thread's stable IDs and public reaction counts. Private
// reader checks and generated suggestions never enter assignment materials.
const examples = structuredClone(posts.map(post => ({
  ...post,
  arguments: DebateChecks.examples(post).comments.map(({ name, text, source, replyTo }, index) => {
    const { up = 0, down = 0, requests = 0 } = DebateChecks.demoReactions?.[post.id]?.[index] || {}
    return {
      id: 'seed' + index, name, text, source: source || '',
      parent: replyTo == null ? '' : 'seed' + replyTo, up, down, requests,
    }
  }),
})))

export const rubric = [
  { label: 'Quality of evidence', max: 30 },
  { label: 'Critical reasoning', max: 30 },
  { label: 'Constructive debate', max: 20 },
  { label: 'Reflection and intellectual honesty', max: 20 },
]

const names = [
  'Mei Sato', 'Rina Fujita', 'Minh Tran', 'Hana Park', 'Dani Reyes', 'Ren Ishikawa',
  'Aisha Rahman', 'Kenta Ono', 'Maya Chen', 'Luis Rivera', 'Hina Mori', 'Nadia Khan',
  'Sora Hayashi', 'Leila Haddad', 'Arjun Rao', 'Yuna Ito', 'Leo Santos', 'Amara Okafor',
  'Kai Nakamura', 'Nina Nguyen', 'Akira Kondo', 'Sofia Cruz', 'Min Seo', 'Haruto Abe',
  'Nora Aziz', 'Tariq Ali', 'Natsuki Ito', 'Samira Shrestha', 'Yusuf Malik', 'Emi Watanabe',
  'Jonas Weber', 'Pim Chaiya',
]

const nutrition = {
  id: 'nutrition', platform: 'X', author: 'Lunchbox Lab', age: '3h',
  text: 'A medium orange has more vitamin C than half a cup of raw red bell pepper. Citrus wins every time! 🍊',
  claim: 'Does a medium orange contain more vitamin C than half a cup of raw red bell pepper?',
  verdict: 'false',
  short: 'For the portions shown, the pepper has about 25 mg more vitamin C.',
  summary: 'Table 2 from the U.S. National Institutes of Health lists 70 mg for a medium orange and 95 mg for half a cup of raw sweet red pepper. The figures compare these portions only.',
  framing: '“Every time” turns one comparison into a rule. The type of pepper matters. The same table lists 60 mg for half a cup of raw green pepper.',
  sources: [
    { title: 'NIH Office of Dietary Supplements · Vitamin C in foods, Table 2', url: 'https://ods.od.nih.gov/factsheets/VitaminC-HealthProfessional/' },
    { title: 'FDA · Understanding serving sizes', url: 'https://www.fda.gov/food/nutrition-facts-label/serving-size-nutrition-facts-label' },
  ],
}

const framing = {
  messi: '“Best” sounds like a measurable ranking. The words “for me” show that the author values a particular kind of play.',
  fuji: 'The caption names a hotel and a time of day. Those details make the story feel specific, but neither establishes where the mountain is.',
  moon: 'The title uses “far side” in relation to Earth. Which side receives sunlight depends on the direction of the Sun.',
  x: 'The post pairs a familiar observation with an explanation. You can accept what we see from Earth and still test the proposed cause.',
  bath: 'The number seven describes a named group of attractions. It says nothing about the total number of hot springs in Beppu.',
  tea: 'The superlative expresses enthusiasm. It offers no criteria for comparing summer drinks.',
}

function makeCatalog() {
  return [...examples, nutrition].map(p => ({
    id: p.id, platform: p.platform, author: p.author, age: p.age, text: p.text,
    avatar: p.avatar || '', media: p.media || '', url: '',
    claim: p.claim, verdict: p.verdict, short: p.short, summary: p.summary,
    framing: p.framing || framing[p.id] || '',
    sources: structuredClone(p.replySources || p.sources),
    arguments: structuredClone(p.arguments || []),
  }))
}

// Day offsets are relative to today's date in Beppu. All deadlines are 23:59 JST.
const lessons = [
  {
    id: 'election', postId: 'share', title: 'Did votes disappear overnight?',
    instructions: 'Read this fictional election post as it would appear in your feed. Record your first impression. Then find out how election officials report partial results and compare your explanation with the practice tally in the discussion.',
    questions: ['What does each percentage measure?', 'What would you need to know to test the accusation?', 'How would you caption the chart for someone who disagrees with you?'],
    start: -5, due: 3, started: 24, submitted: 19, minSources: 1,
  },
  {
    id: 'fuji', postId: 'fuji', title: 'Mount Fuji from a Beppu hotel?',
    instructions: 'Check the location in this travel post. Find a reference for each place and explain what geography can establish about the view.',
    questions: ['Which details helped you locate the scene?', 'Can you challenge a caption without knowing how the image was made?'],
    start: -12, due: -5, started: 31, submitted: 30, minSources: 2,
  },
  {
    id: 'messi', postId: 'messi', title: 'Is Messi the best in the world?',
    instructions: 'Choose a specific match record. Decide which parts of the fan’s argument it can settle. Respond to someone who would choose a different measure of greatness.',
    questions: ['What would “best” mean to a goalkeeper?', 'Could two fans agree on every statistic and still disagree on the ranking?'],
    start: -19, due: -12, started: 32, submitted: 31, minSources: 1,
  },
  {
    id: 'moon', postId: 'x', title: 'Does the Moon rotate?',
    instructions: 'Sketch the Moon at four points around Earth. Check your model against a scientific source and explain your reasoning to a classmate.',
    questions: ['Which part of the post describes an observation?', 'How could you test the explanation with two objects in the classroom?'],
    start: -26, due: -19, started: 32, submitted: 32, minSources: 1,
  },
  {
    id: 'nutrition', postId: 'nutrition', title: 'Which serving has more vitamin C?',
    instructions: 'Trace this lunchbox tip to a food composition table. Record the portions, preparation and units. Explain how changing one detail could affect the comparison.',
    questions: ['Which two rows of the table match the post?', 'Would the same comparison hold for a different type of pepper?'],
    start: -3, due: 7, started: 10, submitted: 4, minSources: 1,
  },
]

// Each group is a thread. Replies address its opening argument. Source numbers
// are zero-based references to the assignment post's verified reading list.
const cite = (text, source) => ({ text, source })
const discussions = {
  election: [
    [
      'I copied the practice tally for our fictional race. At midnight A had 520 of 1,000 votes. At 6 AM A had 560 of 1,200. Can we get the two percentages on the chart from that?',
      'Yes. I divided 560 by 1,200 and got 46.67%. I’d assumed the number of ballots stayed the same overnight.',
      'A gains 40 and B gains 160. That accounts for all 200 new votes. I’d like to see those counts below each point.',
    ],
    [
      'I thought every ballot had to be counted before the polls closed. What could officials still be doing at midnight?',
      cite('The election commission says ballots can still be under review. It helped me separate the deadline to vote from the time it takes to count.', 0),
      cite('Pennsylvania is one example. Counties there can only start opening mail ballots at 7 AM on Election Day. Other states have their own rules.', 1),
    ],
    [
      'I lean toward “misleading.” The plotted numbers check out. The trouble starts with what the writer says happened.',
      'I rated the sentence about deletion. Our class tally shows A went up, so I called that sentence false. We might be grading different parts of the post.',
      'I’d split the headline into two claims and give the graphic its own caption. That would make our disagreement easier to see.',
    ],
    [
      'Would you publish the chart while votes were still coming in? I worry a screenshot would travel without the update.',
      cite('I would publish it with “unofficial” next to the time and the total ballots counted so far. The EAC explains why that label matters.', 0),
      'I’d add the numbers right on the chart. A link to a table would disappear in the screenshot too.',
    ],
    [
      'If I only had these percentages I’d choose “unverified.” What would count as evidence of a deletion?',
      'I’d want two timestamped returns for the same precincts and an explanation of any corrections. A line pointing down tells me too little.',
      cite('The FAQ explains why late updates happen. It can’t verify what happened in an invented race. For that we have the practice tally.', 0),
    ],
    [
      '“Our votes” made me imagine my candidate losing. I tried reading it again with A and B swapped.',
      'That worked for me. If I were cheering for B, I’d ask where those 160 votes came from and check the same records.',
      'My rewrite would be “A gains 40 votes and loses the lead as 200 more ballots are counted.” Does that cover both changes?',
    ],
    [
      'The gap on the chart is 5.3. Is that the percentage of ballots that changed?',
      'It’s a difference of 5.3 percentage points between two shares. The number of ballots changed by 200.',
      'I tried a smaller example. If I have two of three marbles and you add two more of yours, my share drops but I still have both of mine.',
    ],
  ],
  fuji: [
    [
      cite('The steam reminded me of Kannawa. The travel guide puts that part of Beppu in Kyushu. What can we check about the peak?', 1),
      cite('The mountain guide puts Fuji on the Shizuoka–Yamanashi border. I used those two place names to find it.', 0),
      'A real-looking foreground persuaded me to accept the whole image. Checking each landmark separately helped.',
    ],
    [
      'Could a zoom lens make the mountain look this close?',
      'Only if there’s a line of sight in the first place. Try looking at the distance on a map of Japan.',
      'I’d draw a line from the coast to the peak first. Zoom changes framing, but it can’t bring a mountain above the horizon.',
    ],
    [
      'If the author got the mountain wrong, does that mean the whole photo is generated?',
      'A mistaken caption or an edited background would also fit. I’d want the original file before guessing which.',
      'I’d challenge the location in a reply and ask the creator for a wider shot.',
    ],
    [
      'What if the hotel room had a picture of Fuji on the wall? I’m trying to see if there’s another reading.',
      'The phrase “this view” and the steam rising outside led me to read it as a landscape.',
      'That’s a useful reminder to describe exactly what we’re testing. I checked the claim about the outdoor view.',
    ],
    [
      'I started by asking which prefecture Beppu is in.',
      cite('The tourism guide places Beppu in Oita. That gives us a starting point even without a hotel name.', 1),
      'I’d add the two locations to one map at the same scale. Separate close-ups made them hard to compare.',
    ],
    [
      'Does “no filters” make anyone here trust the post more?',
      'At first, yes. Then I realized it tells me nothing about where the camera was.',
      'I’d rather see a location and a second angle taken from the same road.',
    ],
    [
      'I thought a mountain could be visible from another island. Is the island boundary enough evidence?',
      'Good point. A narrow channel would be different. Here the two landmarks are hundreds of kilometers apart.',
      'I’ll add the distance to my explanation. I’d only written down the prefectures.',
    ],
    [
      'Would it be fair to use this picture in a local travel brochure if it had a caption?',
      'For an imaginary postcard, maybe. For hotel advertising I’d want the actual view.',
      'I’d keep the label on the image itself so it travels with a screenshot.',
    ],
    [
      'How much can we tell from the snow on the peak?',
      'I know snowy peaks that look alike. The place names are a better starting point for me.',
      cite('The mountain guide also gives a height and a map. I’d start there before trying to identify it by shape.', 0),
    ],
  ],
  messi: [
    [
      cite('In the 2022 final Messi scored twice and Mbappé scored three. Would the higher scorer always be your pick?', 0),
      'For finishing in that match, probably. Across a season I’d care about chances created too.',
      'A goalkeeper in the same game could be my pick without scoring at all.',
    ],
    [
      '“For me” changed how I read the caption. It sounds like an invitation to talk about a favorite.',
      'I missed those words because I went straight to “best in the world.”',
      'The title sounds absolute. Would “my favorite playmaker” tell the reader more?',
    ],
    [
      'Can we settle this by looking up who won the World Cup?',
      cite('FIFA can settle which team won in 2022. Picking one player still needs a criterion.', 0),
      'I’d be wary of comparing one player’s international teammates with another player’s club teammates.',
    ],
    [
      'What evidence would you want for that bit about the passes?',
      'A couple of full match clips. A highlight reel would leave out the attempts that failed.',
      'I’d ask two people to mark where a passing lane opens, then compare their notes.',
    ],
    [
      'Would winning a shootout count as scoring a goal in the match?',
      cite('The match report lists a 3–3 draw and a separate 4–2 shootout. I kept those figures apart.', 0),
      'That distinction matters if we’re comparing goals. We still have to agree on whether goals are the right measure.',
    ],
    [
      'I’m a Messi fan, but the strongest part of this post for me is the question at the end.',
      'Same here. It leaves room for someone who cares more about defending.',
      'I’d answer with my own criterion before giving my pick.',
    ],
    [
      'I used to think calling something an opinion meant evidence was irrelevant.',
      'A match report can correct my memory even if it doesn’t change my favorite player.',
      'I’m going to include a statistic and a sentence about why I value it.',
    ],
    [
      'How would we compare players who never played in the same era?',
      'We could compare each player with their peers, but we’d have to agree on which competitions to include.',
      'I’d be comfortable saying which player I prefer watching. A universal ranking is much harder.',
    ],
  ],
  moon: [
    [
      'If the Moon turned, wouldn’t we eventually see its back?',
      cite('I followed the face in NASA’s animation. It turns with the orbit, so the same side keeps pointing toward Earth.', 1),
      'Try fixing your eyes on a chair while walking around it. By the time you get back you’ve turned around once.',
    ],
    [
      'I marked one side of a ball with tape. Which way should the tape point for a no-spin model?',
      'Keep it facing the classroom door while you move the ball around a book.',
      'Now try pointing it at the book the whole time. Your wrist has to turn.',
    ],
    [
      'Is the far side always dark if we can never see it from here?',
      cite('Look at where the Sun is at new moon. It lights the side facing away from Earth.', 0),
      'I moved the lamp around in my sketch and realized I was mixing up Earth and the Sun.',
    ],
    [
      'I’m confused by “locked.” It sounds like the Moon is fixed in place.',
      'I read it as two periods locked together. They take the same amount of time.',
      cite('NASA’s diagram helped because I could follow a point on the surface for a full trip.', 1),
    ],
    [
      'Could we explain the post in two separate sentences?',
      'First say what someone looking up sees. Then make a prediction about how the Moon moves.',
      'That gives us two things to check. The first part sounded familiar enough that I accepted both.',
    ],
    [
      'What would happen if it spun twice per orbit?',
      'Try turning the model half a turn by the first quarter of the circle. Its mark stops facing the middle.',
      'So seeing the same face tells us something about the rate. It’s a useful clue.',
    ],
    [
      'A top-down view of the orbit was easier for me than pictures taken from Earth.',
      'Could we put the two views side by side? I want to see what each observer calls a turn.',
      'I drew an arrow to the wall and one to Earth. They stop lining up as soon as the model moves.',
    ],
  ],
  nutrition: [
    [
      'I found an orange juice row and a whole orange row. Which one are we supposed to compare?',
      cite('I used the medium fruit. The juice entry is for three quarters of a cup, which the caption never mentions.', 0),
      'I also had to double-check the color. The table lists green and red peppers separately.',
    ],
    [
      'Would it be fairer to use equal weights?',
      cite('That would answer a different question. The FDA page helped me read each amount with its stated portion.', 1),
      'I’d like to see both comparisons, with the serving sizes printed alongside the numbers.',
    ],
  ],
}

// First impressions, reading notes and later reasoning are authored separately.
// A change of mind can earn full credit, as can a well-supported dissent.
const work = {
  election: {
    first: [
      ['supported', 'A had more than half the votes and then less than half. The line looks like a loss to me.'],
      ['supported', 'Both points have exact percentages. I assumed the reporter had checked the accusation.'],
      ['unverified', 'I need to know how many ballots each point represents.'],
      ['supported', 'I read the drop as votes going from A to B.'],
      ['misleading', 'The chart looks precise but the caption makes a big leap.'],
      ['supported', 'Six hours seems like a short time for a lead to disappear.'],
      ['false', 'A smaller share could just mean more people voted for B in the next batch.'],
      ['unverified', 'Who supplied these numbers and which precincts had reported?'],
    ],
    notes: [
      [0, 'The EAC calls election-night totals unofficial.', 'An early lead can change while eligible ballots are still being counted.'],
      [0, 'The EAC lists provisional and mail ballots among those counted later.', 'That gives me another explanation for a growing total.'],
      [0, 'The commission distinguishes preliminary reports from final results.', 'The agency explains the process. I need the class tally to test the numbers here.'],
      [1, 'Pennsylvania allows counties to start opening mail ballots on Election Day.', 'That is one way a count could still be running overnight.'],
      [1, 'In Pennsylvania the time to begin opening mail ballots is 7 AM on Election Day.', 'A ballot can be received before it appears in a reported total.'],
    ],
    findings: [
      'A gained 40 votes as the total increased by 200.',
      'A went from 520 of 1,000 to 560 of 1,200 in the practice tally.',
      'The extra 200 ballots split 40 for A and 160 for B.',
      'The graphic rounds 560 divided by 1,200 to 46.7%. A started at 520 votes.',
      'B gained 160 votes and A gained 40. Both counts increased.',
    ],
    conclusion: [
      'The fictional figures contradict the claim that A lost votes.',
      'A lower percentage here reflects a growing total. The deletion claim is false.',
      'Adding the new ballots explains both points on the chart without deleting any votes.',
      'The chart tracks A’s share. The accusation about A’s actual count fails against the full tally.',
    ],
    dissent: {
      6: ['misleading', 'I assessed the entire post. The two plotted percentages are accurate, but the caption turns them into a false accusation.'],
      12: ['unverified', 'I have only the graphic and an illustrative tally. I’d want an audit trail before making any claim about the intent of election officials.'],
      16: ['misleading', 'The line faithfully draws the two percentages. Leaving out the rising number of ballots makes the drop look like a loss of votes.'],
    },
    change: ['I checked the denominator at each time.', 'I added the next batch to each candidate separately.', 'I calculated each share from the full tally.', 'I separated the shape of the line from the allegation in the caption.'],
    reflect: ['I’ll ask for raw counts whenever I see a percentage change.', 'I would ask the newsroom to show the size of each batch.', 'I’ll read a political claim again with the candidate names reversed.'],
  },
  fuji: {
    first: [
      ['unverified', 'The hot spring steam looks familiar, but I don’t know where the camera was.'],
      ['supported', 'The skyline reminds me of the view from the bus near campus.'],
      ['false', 'I remember passing Fuji on the train near Tokyo. Beppu seems much too far away.'],
      ['supported', 'The sky and the steam seem to have the same lighting.'],
      ['misleading', 'I suspect a different mountain has been given a more famous name.'],
      ['unverified', 'Without a hotel name I can’t locate the viewpoint yet.'],
    ],
    notes: [
      [0, 'Japan’s national tourism guide places Fuji between Shizuoka and Yamanashi.', 'This fixes the location of the peak independently of the caption.'],
      [0, 'The Fuji route map is in central Honshu.', 'I compared the location with the claimed hotel city.'],
      [1, 'The Beppu and Yufuin guide puts the city in Oita, on Kyushu.', 'Knowing where the city is lets me check the sightline to Fuji.'],
      [1, 'The resort map locates Beppu on the east side of Kyushu.', 'The steam could fit that location even if the mountain does not.'],
    ],
    findings: [
      'The two tourism maps put Fuji and Beppu hundreds of kilometers apart.',
      'Beppu is in Oita on Kyushu. Fuji rises far away on Honshu.',
      'The guide places Fuji on the Shizuoka–Yamanashi border, far beyond the horizon from Beppu.',
      'Looking across the two maps, the proposed view would span hundreds of kilometers.',
      'The onsen city is on Kyushu. The mountain in the caption is in central Honshu.',
    ],
    conclusion: [
      'I reject the claimed hotel view. I can’t tell who made the image.',
      'That rules out the caption’s sightline even if the steam is real.',
      'A lens could enlarge a visible peak, but Fuji is beyond this horizon.',
      'The distance contradicts the location claim. A separate check would be needed for the image’s origin.',
      'This cannot be a direct view of Fuji from the city named in the caption.',
      'The caption puts the camera too far away to see this mountain.',
    ],
    dissent: {
      4: ['misleading', 'I would flag the mountain identification while leaving the origin of the foreground open.'],
      17: ['misleading', 'The steam could belong to Beppu. I’m challenging the identification of the mountain in the caption.'],
      23: ['unverified', 'The caption is geographically implausible. I’d still want an original file to judge what the camera actually saw.'],
    },
    change: ['I compared both places at one map scale.', 'The paired location guides gave me a test independent of the image.', 'I checked the mountain and the city separately.'],
    reflect: ['Next time I’ll verify the landmarks before studying the pixels.', 'I can dispute a caption without guessing how an image was made.', 'A clear foreground can make me overlook a distant landmark.'],
    feedback: ['Your location check is easy to follow. Add a distance estimate to make the scale clear.', 'Good use of two maps. Be precise about what they can establish about the camera position.', 'You separated the mountain from the foreground. Explain what the original file could add.'],
  },
  messi: {
    first: [
      ['supported', 'I remember Messi scoring in the World Cup final. That felt like proof to me.'],
      ['opinion', 'The writer says “for me” before explaining why they like his passes.'],
      ['false', 'My pick would be a different player with stronger finishing.'],
      ['unverified', 'I would want a full season of numbers before agreeing.'],
      ['opinion', 'Fans can put different weights on goals and playmaking.'],
      ['supported', 'A World Cup win seems like a reasonable way to decide this.'],
    ],
    notes: [
      [0, 'FIFA lists two goals for Messi before the shootout in the 2022 final.', 'The report verifies a performance. The fan chooses how much weight to give it.'],
      [0, 'Mbappé scored three times and Messi twice in the final.', 'Different criteria could point to different players even in the same match.'],
      [0, 'Argentina won the shootout 4–2 after the match ended 3–3.', 'The result belongs to the team. It cannot settle an individual ranking.'],
      [0, 'The official report credits Messi with goals in the 23rd and 108th minutes.', 'A scoring record doesn’t measure the creativity the author praises.'],
    ],
    findings: [
      'The official match report gives us a shared set of facts.',
      'FIFA records Argentina’s result and the names of the scorers.',
      'The 2022 final gives us one game to compare.',
      'The match record lets two fans check the same performances.',
      'A scorer’s name and the minute of a goal are verifiable.',
    ],
    conclusion: [
      'I still have to choose whether I value assists or scoring more.',
      'The fan values vision. Someone else could reasonably choose a great defender.',
      'Calling a player the best depends on what you want the player to do.',
      '“For me” marks a preference that a match report alone cannot decide.',
      'Two fans can agree on the score and disagree on who played best.',
      'A personal ranking depends on which skills count and how much.',
    ],
    dissent: {
      3: ['unverified', 'I’d need a definition of “best” before I could even begin testing the ranking.'],
      12: ['misleading', 'The opening line sounds like an official ranking even though the caption later makes the preference clear.'],
      22: ['unverified', 'The available match data cannot measure which passing options other players saw.'],
    },
    change: ['I separated a match result from my choice of criteria.', 'I considered how a goalkeeper might define greatness.', 'I compared scoring and creativity as different standards.'],
    reflect: ['I can enjoy a strong opinion and still ask for evidence behind its examples.', 'I’ll state my criteria before defending a ranking.', 'One match can correct my memory without deciding my favorite player.'],
    feedback: ['You identified a checkable detail. Try comparing two criteria using the same match.', 'Good distinction between a team result and an individual ranking. Give a counterexample next time.', 'You kept a clear boundary between evidence and judgment. Say what would change your own ranking.'],
  },
  moon: {
    first: [
      ['supported', 'Seeing the same face every night sounds like evidence that the Moon stays still.'],
      ['supported', 'I thought a rotating Moon would show us all sides.'],
      ['unverified', 'I need to see the orbit from above before deciding.'],
      ['false', 'It has to turn to keep one side pointed at us.'],
      ['supported', 'The phrase “tidally locked” sounds like the Moon is fixed.'],
      ['misleading', 'The familiar view may be right even if the explanation is wrong.'],
    ],
    notes: [
      [1, 'NASA shows one turn for one orbit.', 'The two motions keep the near side facing us.'],
      [1, 'The same marked point stays aimed at Earth during a full circuit.', 'The Moon’s orientation changes relative to a distant observer.'],
      [0, 'NASA describes the Moon’s rotation and orbit as synchronized.', 'A stationary model would show different faces from Earth.'],
      [0, 'The time to rotate once matches the time to orbit Earth once.', 'Seeing the same side is compatible with rotation.'],
    ],
    findings: [
      'NASA describes one rotation during each orbit.',
      'The spin and the orbit take the same amount of time.',
      'The Moon turns once as it circles Earth.',
      'A mark on the Moon keeps pointing inward throughout one orbit.',
      'The near side remains in view as the Moon spins in step with its orbit.',
    ],
    conclusion: [
      'The Moon really does turn, even though we keep seeing the same face.',
      'The post correctly describes the view but gets the motion wrong.',
      'A Moon with no spin would show us different sides as it went around.',
      'My model needs a turn to keep the marked side facing the center.',
      'This synchronized motion contradicts the claim of zero spin.',
      'That makes “doesn’t rotate” a false explanation.',
    ],
    dissent: {
      5: ['misleading', 'I wanted my label to acknowledge that the familiar face is a real observation.'],
      12: ['misleading', 'The appearance is familiar. The jump from appearance to cause is where this goes wrong.'],
      17: ['misleading', 'I agree with the second half about the view but disagree with the first half about the spin.'],
      25: ['unverified', 'I understand the diagram but would like to see measurements of the rotation period.'],
      29: ['misleading', 'The view from Earth is described fairly. The proposed explanation is faulty.'],
    },
    change: ['I watched a marked spot through one orbit.', 'I tried standing in the middle of the model.', 'I looked at the motion from above.', 'I compared a spinning model with one that faced the wall.'],
    reflect: ['I’ll test an explanation before accepting it just because the observation sounds right.', 'Next time I’ll label the observer in my diagram.', 'Changing where I stood made the motion easier to understand.'],
    feedback: ['You found a useful diagram. Describe what the marker does after a quarter turn.', 'Your model is a good start. Include a prediction for the alternative explanation.', 'Your source connects the two motions. Identify where the observer is standing in your explanation.'],
  },
  nutrition: {
    first: [
      ['supported', 'I always associate oranges with vitamin C.'],
      ['unverified', 'I’d like to know the serving sizes used in the table.'],
      ['false', 'I recall red peppers having a high vitamin C content.'],
      ['supported', 'The orange is a whole fruit and the pepper is only half a cup.'],
    ],
    notes: [
      [0, 'NIH lists 70 mg for a medium orange and 95 mg for half a cup of raw red pepper.', 'The pepper supplies 25 mg more for these portions.'],
      [0, 'The table lists raw sweet red and green peppers in separate rows.', 'The green pepper figure would give a different result. I used red as specified.'],
      [1, 'FDA explains that nutrient amounts refer to the stated serving size.', 'I checked the portion in each row before comparing the amounts.'],
    ],
    findings: [
      'The pepper has 95 mg in the stated portion and the orange has 70 mg.',
      'Table 2 gives the orange 25 mg less vitamin C for this comparison.',
      'I found 95 mg for the raw red pepper, above the 70 mg listed for the orange.',
      'For the listed portions, 95 mg in the pepper exceeds 70 mg in the orange.',
    ],
    conclusion: ['The post reverses the order for those portions.', 'The specific comparison fails even before testing “every time.”'],
    change: ['I checked that I had the row for raw red pepper.', 'I compared the milligrams for each named serving.'],
  },
}

function threadComments(assignment, participants, at, start) {
  const comments = []
  for (const thread of discussions[assignment.id]) {
    const root = assignment.id + '-' + (comments.length + 1)
    for (const line of thread) {
      const i = comments.length
      const id = assignment.id + '-' + (i + 1)
      const source = typeof line === 'string' ? '' : assignment.post.sources[line.source].url
      const others = participants.filter(student => student !== participants[i])
      const voters = [...others.slice(i), ...others.slice(0, i)]
      const n = Math.min(voters.length - 2, 1 + (i * 5 + 3) % 8)
      comments.push({
        id, assignmentId: assignment.id, studentId: participants[i],
        text: typeof line === 'string' ? line : line.text, source,
        parent: id === root ? '' : root,
        up: voters.slice(0, n), down: i % 4 === 3 ? [voters[n]] : [],
        requests: !source && i % 5 === 0 ? [voters[n + 1]] : [],
        createdAt: at(start + 1, 1, i * 24 + i % 7),
      })
    }
  }
  return comments
}

function research(assignment, i) {
  const { notes } = work[assignment.id]
  const selected = [notes[i % notes.length]]
  // Geography needs both maps. The nutrition table is always the primary citation.
  if (assignment.minSources === 2 || i % 3 === 1 || (assignment.id === 'nutrition' && selected[0][0] === 1)) {
    const other = notes.filter(([source]) => source !== selected[0][0])
    if (other.length) selected.push(other[i % other.length])
  }
  return selected.map(([source, notes, impact]) => ({ url: assignment.post.sources[source].url, notes, impact }))
}

// The rubric rewards reasoning and participation, independently of verdict matching.
function grade(id, i, participated) {
  if (i === 0) {
    const [scores, feedback] = {
      moon: [[20, 19, 14, 16], 'Mei, your question helped the class test the model. Next time describe what you saw after a quarter turn.'],
      messi: [[25, 24, 16, 17], 'You used the match record to open a real disagreement about criteria. Try making the strongest case for a defender too.'],
      fuji: [[29, 28, 18, 19], 'Mei, checking both locations made your conclusion persuasive. I especially liked how you left the image’s origin open.'],
    }[id]
    return { scores, feedback, returned: true }
  }
  const progress = { moon: 0, messi: 2, fuji: 4 }[id]
  const scores = [
    18 + progress + (i * 3) % 9,
    17 + progress + (i * 7) % 10,
    participated ? 11 + progress + (i * 3) % 6 : 0,
    12 + Math.floor(progress / 2) + (i * 5) % 7,
  ]
  const feedback = participated
    ? work[id].feedback[(i + progress) % 3]
    : 'Your evidence is recorded. In the next discussion, bring a source to a classmate’s question and explain how it helps.'
  return { scores, feedback, returned: true }
}

function submission(assignment, lesson, studentId, i, participated, at) {
  const { id, post } = assignment
  const task = work[id]
  const [verdict, reason] = task.first[i % task.first.length]
  const finalReady = i < lesson.submitted
  const initial = { verdict, reason, confidence: 42 + (i * 13 + lesson.started) % 45 }
  const row = {
    assignmentId: id, studentId, initial, final: null, reflection: '', grade: null,
    sources: finalReady || i < lesson.started - 2 ? research(assignment, i) : [],
    updatedAt: at(lesson.start + 2, 2, i * 14), submittedAt: '',
  }
  if (!finalReady) return row

  const finding = task.findings[i % task.findings.length]
  const conclusion = task.conclusion[Math.floor(i / task.findings.length) % task.conclusion.length]
  const [label, justification] = task.dissent?.[i] || [post.verdict, conclusion]
  row.final = {
    verdict: label, reason: finding + ' ' + justification,
    confidence: label === 'unverified' ? 54 : 71 + (i * 11 + lesson.submitted) % 28,
    change: label === verdict ? '' : task.change[i % task.change.length],
  }
  const submitDay = assignment.status === 'closed' ? lesson.due - 1 : lesson.start + 2
  row.submittedAt = at(submitDay, 2, i * 19)
  row.updatedAt = row.submittedAt
  if (assignment.status === 'closed' || assignment.reveal === 'submit') {
    row.reflection = task.reflect[i % task.reflect.length]
    row.updatedAt = at(assignment.status === 'closed' ? lesson.due + 1 : submitDay + 1, 2, i * 17)
  }
  if (assignment.status === 'closed') row.grade = grade(id, i, participated)
  return row
}

export function seed() {
  const today = new Date(Date.now() + 9 * 3600_000)
  function at(days, hour = 14, minute = 59) {
    return new Date(Date.UTC(today.getUTCFullYear(), today.getUTCMonth(), today.getUTCDate() + days, hour, minute)).toISOString()
  }
  const students = names.map((name, index) => ({ id: 's' + (index + 1), name }))
  const studentIds = students.map(s => s.id)
  const catalog = makeCatalog()
  const assignments = []
  const submissions = []
  const comments = []
  for (const lesson of lessons) {
    const { id, title, instructions, questions, minSources, start, due } = lesson
    const { arguments: publicThread, ...post } = structuredClone(catalog.find(p => p.id === lesson.postId))
    const assignment = {
      id, classId: 'media', title, instructions, questions: [...questions], minSources,
      deadline: at(due), createdAt: at(start, 1, 0), debate: true,
      reveal: id === 'election' ? 'submit' : 'close',
      status: due < 0 ? 'closed' : 'published',
      post, arguments: id === 'election' ? publicThread.slice(0, 2) : [],
      rubric: structuredClone(rubric),
    }
    assignments.push(assignment)
    // Mei is new to the election. She has saved a first impression on nutrition.
    const participants = id === 'election' ? studentIds.slice(1, lesson.started + 1)
      : id === 'nutrition' ? [...studentIds.slice(1, lesson.started), 's1']
      : studentIds.slice(0, lesson.started)
    const thread = threadComments(assignment, participants, at, start)
    comments.push(...thread)
    participants.forEach((studentId, i) => {
      submissions.push(submission(assignment, lesson, studentId, i, thread.some(c => c.studentId === studentId), at))
    })
  }
  return {
    teacher: { id: 't1', name: 'Professor Tanaka' }, students,
    classes: [{
      id: 'media', name: 'Media Literacy and Critical Thinking', subject: 'Media studies',
      description: 'A fictional seminar at Ritsumeikan Asia Pacific University in Beppu, Japan. Practice checking claims, weighing evidence and disagreeing respectfully.',
      code: 'APU632', studentIds, archived: false,
    }],
    assignments, submissions, comments, catalog, plan: 'Classroom', credits: 0,
  }
}
