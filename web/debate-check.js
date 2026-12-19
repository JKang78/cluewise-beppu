// Editorial examples for the sample posts. Unmatched replies need a live check.
;(() => {
  'use strict'
  const entry = (verdict, text, summary, prompt) => ({
    text,
    check: { verdict, summary, ...(prompt ? { prompt } : {}) },
  })
  const incorrect = (...args) => entry('false', ...args)
  const supported = (...args) => entry('supported', ...args)
  const view = (...args) => entry('opinion', ...args)
  const by = (name, statement, replyTo, sourceIndex) => ({
    name, ...statement, ...(replyTo === undefined ? {} : { replyTo }), sourceIndex,
  })

  const threads = {
    count: {
      topic: 'Should election officials post each batch of results or wait?',
      comments: [
        by('Mia', incorrect(
          'The first totals after polls close are final. If the county changes them, shouldn’t it explain what was corrected?',
          'U.S. election-night results are preliminary. Officials may still have eligible mail and provisional ballots to count.',
          'What would you want officials to tell you about the remaining ballots?',
        )),
        by('Jordan', supported(
          'The first update may cover only part of the count, Mia. Pennsylvania counties can’t start opening mail ballots until Election Day.',
          'Pennsylvania’s rules allow counties to begin opening those ballots on Election Day. Counting them can take longer.',
        ), 0, 1),
        by('Hana', view(
          'I’d like each update to say when the next one is due. A long pause is easier to understand when you know to expect it.',
          'Hana is weighing the convenience of scheduled updates against getting results sooner.',
          'How often would you want an update?',
        )),
      ],
      samples: [
        incorrect(
          'A change in the lead overnight proves fraud.',
          'A lead can change as eligible ballots arrive in the reported totals. A change alone cannot establish fraud.',
          'What evidence beyond the timing would help explain the change?',
        ),
        supported(
          'A county can publish its first results while it’s still counting eligible ballots.',
          'The U.S. Election Assistance Commission explains that the initial results are unofficial and can change during counting.',
        ),
        view('Could the county list which ballots are still being counted? That would help me judge how close we are to a final result.', 'This proposes a way to explain partial results.'),
      ],
    },
    share: {
      topic: 'Should a news chart always show vote counts alongside percentages?',
      comments: [
        by('Noah', incorrect(
          'A’s share dropped from 52% to 46.7%, so A lost votes. Does anyone have the counts behind those percentages?',
          'In the fictional tally, A rose from 520 of 1,000 votes to 560 of 1,200. The total grew faster than A’s count.',
          'Which numbers would you add to this chart?',
        )),
        by('Rina', supported(
          'The full tally helped me make sense of it. A gained 40 votes, while B picked up 160 of the 200 new votes.',
          'In this fictional example, B went from 480 votes to 640. That accounts for 160 of the 200 additional votes.',
        ), 0, 0),
        by('Alex', view(
          'On a phone, I’d keep the percentages easy to read and put a “See vote totals” button right below the chart.',
          'Alex prefers a simpler chart with optional detail.',
          'Would that still work if someone shared a screenshot?',
        )),
      ],
      samples: [
        incorrect('A lost 40 votes overnight.', 'The fictional count rose from 520 to 560 votes for A, a gain of 40.'),
        supported('A’s share fell by 5.3 percentage points on this chart.', 'The fictional chart shows 52.0% and 46.7%. Subtracting the displayed percentages gives 5.3 percentage points.'),
        view('Could we show the vote counts in a second chart? I’d like to see how both candidates’ totals changed.', 'This asks how to present the numbers most clearly.'),
      ],
    },
    messi: {
      topic: 'What makes a player the best, and is Messi your pick?',
      comments: [
        by('Luca', view(
          'I’d pick Messi. I love watching him draw two defenders in and slip a pass to the teammate they’ve left open.',
          'Luca values playmaking when choosing a favorite player.',
        )),
        by('Ana', view(
          'I see the appeal, Luca. I’d still take Ronaldo. In a tight game, I care most about who can finish the one chance they get.',
          'Ana puts more weight on finishing. Fans can reasonably use different criteria.',
        ), 0),
        by('Max', incorrect(
          'I’d give big games more weight. I remember Messi going scoreless against France in the 2022 final.',
          'FIFA records two Messi goals against France, in the 23rd and 108th minutes, before the shootout.',
          'How much weight would you give a single match?',
        )),
      ],
      samples: [
        incorrect('I remember the 2022 World Cup final going to penalties and France winning the shootout.', 'Argentina won the penalty shootout 4–2 after a 3–3 draw.'),
        supported('Messi scored twice in the 2022 World Cup final, even before the shootout.', 'FIFA credits Messi with two goals before the penalty shootout.'),
        view('Messi is the best soccer player in the world.', 'The ranking depends on which qualities you value most.'),
      ],
    },
    fuji: {
      topic: 'Should travel accounts label synthetic views directly on the image?',
      comments: [
        by('Kai', incorrect('I’d have taken this photo at face value. Beppu and Mount Fuji are both on Kyushu, so the view seemed plausible.', 'Beppu is on Kyushu. Mount Fuji is on Honshu, hundreds of kilometers away.')),
        by('Yui', supported('I checked the map because I was curious about the distance. Mount Fuji sits between Shizuoka and Yamanashi on Honshu, hundreds of kilometers from Beppu.', 'Japan’s tourism guide places the mountain on the border of those two prefectures on Honshu.'), 0),
        by('Mei', view(
          'Could the hotel put a real photo beside the illustration? A label would help, but I still want to know what I’d see from the room.',
          'Mei wants a side-by-side comparison when choosing a hotel.',
        ), 1),
      ],
      samples: [
        incorrect('The location makes sense to me because Mount Fuji is in Beppu.', 'Mount Fuji is on Honshu. Beppu is on a different island, Kyushu.'),
        supported('Beppu is in Oita Prefecture on Kyushu, a different island from Mount Fuji.', 'Japan’s tourism guide places Beppu in Oita Prefecture on Kyushu.'),
        view('I’d put a small label on the photo. If someone saves a screenshot to plan a trip, they’ll still know it’s an illustration.', 'This is a preference about where to put a disclosure.'),
      ],
    },
    moon: {
      topic: 'Should science videos retire the phrase “dark side of the Moon”?',
      comments: [
        by('Sam', incorrect('I’d keep “dark side.” Since that side always faces away from us, it never gets any sunlight.', 'The far side faces away from Earth. It still has day and night.')),
        by('Ari', supported('What helped me was picturing a new moon. The side we can’t see from Earth is the one facing the Sun.', 'At that phase, sunlight falls on the side facing away from Earth.'), 0),
        by('Jules', view(
          'I’d keep “dark side” in the title as a question. That’s what I searched for. Then I’d show Ari’s new moon example in the first ten seconds.',
          'Jules suggests using a familiar search phrase to introduce the explanation.',
        ), 1),
      ],
      samples: [
        incorrect('My understanding is that sunlight only reaches the side of the Moon we see from Earth.', 'Sunlight reaches both sides as the Moon orbits Earth.'),
        supported('Both sides of the Moon experience day and night as it travels around Earth.', 'Each side faces the Sun during part of the lunar cycle.'),
        view('I’d use “far side” because it tells me where to look without suggesting how bright it is.', 'This is a preference about terminology.'),
      ],
    },
    x: {
      topic: 'Is a live demonstration clearer than a diagram for tidal locking?',
      comments: [
        by('Leo', incorrect('The diagram seems clear to me. We keep seeing the same face because the Moon doesn’t turn on its axis.', 'The Moon spins on its axis. Its spin and orbit take the same amount of time.')),
        by('Maya', supported('Try walking around a chair while facing it. You’ll turn once, just as the Moon does on each trip around Earth.', 'NASA explains that this synchronized rotation keeps the same side facing Earth.'), 0),
        by('Tomo', view(
          'Maya, I tried it. I’d put four paper arrows on the floor to mark which way my toes point at each stop. Then I could draw my own diagram.',
          'Tomo proposes combining the demonstration with a drawing.',
        ), 1),
      ],
      samples: [
        incorrect('The Moon travels around Earth without rotating on its own axis.', 'The Moon rotates once during each orbit around Earth.'),
        supported('The Moon is tidally locked to Earth, so one rotation takes as long as one orbit.', 'Its rotation period matches its orbital period, the condition known as tidal locking.'),
        view('Could two people act this out? I’d like to see what each person sees as one circles the other.', 'This suggests a way to teach the concept.'),
      ],
    },
    bath: {
      topic: 'Would you rather visit all the Hells of Beppu or pick just a few?',
      comments: [
        by('Jun', incorrect('I’d try to visit them all. With only five sites in the Hells of Beppu, I think we could take our time at each one.', 'Japan’s tourism authority lists seven sites in the group.')),
        by('Aiko', supported('I’d leave time to travel between districts, Jun. The seven sites are spread across Kannawa and Kamegawa.', 'The tourism guide identifies both of these Beppu districts.'), 0),
      ],
      samples: [
        incorrect('I’d stay in Kannawa since all seven Hells of Beppu are in that district.', 'The seven sites span both Kannawa and Kamegawa.'),
        supported('The Hells of Beppu include seven hot spring sites.', 'Japan’s tourism authority lists seven sites under that name.'),
        view('I’d pick two and take my time. Which pair would give a first-time visitor the most variety?', 'This describes a personal travel preference.'),
      ],
    },
    tea: {
      topic: 'Should food posts make it clearer when a ranking is personal?',
      comments: [
        by('Sora', view('I read this as enthusiasm. “Nothing else comes close” is exactly how I’d tell a friend about a drink I love.', 'This is an interpretation of the caption.')),
        by('Ren', view('I read it that way too. I still prefer “my favorite” because it feels like an invitation to share mine.', 'Ren is suggesting a different tone for the post.'), 0),
        by('Nia', view(
          'For a friend’s summer photo, I’m with Sora. If a café called its drink “the best in Beppu,” I’d want to know who did the tasting.',
          'Nia would read the same words differently in a personal post and an advertisement.',
        ), 0),
      ],
      // Here the caption itself is the evidence. Personal taste has no factual ranking.
      samples: [
        incorrect('I was surprised the author picked hot matcha as the best part of summer.', 'The caption says “Iced matcha is the best part of summer.” It refers to an iced drink.'),
        supported('The author calls iced matcha “the best part of summer” in the caption.', 'That accurately quotes the caption’s preference. The ranking itself is subjective.'),
        view('I’d go with cold barley tea. That toasted flavor always reminds me of summers at home.', 'This is a personal taste preference.'),
      ],
    },
    onsen: {
      topic: 'Would you visit Beppu for the day or stay overnight?',
      comments: [
        by('Emi', view(
          'I’d stay over for the morning. Walking out of a bath with wet hair and nowhere to be until breakfast is my favorite part of a trip.',
          'Emi values a relaxed start to the next day.',
        )),
        by('Dan', view(
          'That sounds lovely, Emi. With my budget I’d take the early train, put the room money toward lunch and leave the afternoon open.',
          'Dan would spend a limited travel budget on a meal instead of lodging.',
        ), 0),
        by('Mika', view(
          'How far are you coming from? I’d spend an hour on the train each way for a good bath. Three hours each way and I’m packing pajamas.',
          'Mika would base the decision on travel time.',
        )),
      ],
      samples: [
        incorrect('I read that the traveler wants to catch the train after dark.', 'The post says the traveler wants to go home before dark.'),
        supported('The proposed day trip includes a walk through Kannawa and a long lunch.', 'The traveler lists both in the post.'),
        view('I’d stay overnight so I could take an evening walk without watching the clock.', 'This is a personal travel preference.'),
      ],
    },
    phones: {
      topic: 'Where should phones go during class?',
      comments: [
        by('Tariq', view(
          'I’d rather put mine in my bag. Even face down, the second it buzzes I’m guessing who just messaged me.',
          'Tariq prefers to keep the phone out of reach to help him concentrate.',
        )),
        by('Lin', view(
          'I use mine to translate a word when I get stuck. I’d hate having to interrupt a discussion every time I need permission.',
          'Lin wants quick access to translation during class.',
        ), 0),
        by('Rose', view(
          'Could we agree on silent mode and let everyone choose desk or bag? I’d try it for a week, then ask the class what got in the way.',
          'Rose proposes a short trial and a classroom discussion about the results.',
        ), 1),
      ],
      samples: [
        incorrect('The post asks students to hand their phones to the teacher.', 'The proposed rule keeps phones on the desk.'),
        supported('The author would let students pick up their phones for a class task.', 'The post explicitly makes an exception for using a phone for a task.'),
        view('I’d leave the choice to each student and ask everyone to mute notifications.', 'This is a preference about classroom rules.'),
      ],
    },
    var: {
      topic: 'Should a referee get just one minute to review a goal?',
      comments: [
        by('Idris', incorrect(
          'Isn’t a minute pretty close to the rule already? I thought the referee had to stop the review after two minutes.',
          'The IFAB protocol sets no maximum duration for a review. It asks officials to work efficiently while prioritizing accuracy.',
        )),
        by('Lena', supported(
          'I looked it up after a long wait on Saturday, Idris. There’s no time limit, even when the referee checks several incidents before a goal.',
          'IFAB specifically mentions complex reviews involving several decisions when explaining why there is no deadline.',
        ), 0, 0),
        by('Oscar', view(
          'Give me a line on the big screen saying “checking a possible handball.” I can wait if I know what everyone’s looking at.',
          'Oscar wants an explanation during the wait.',
          'What would you want to see if the review took another minute?',
        )),
      ],
      samples: [
        incorrect('The video assistant always has the final say on a goal.', 'Under IFAB’s protocol the referee makes the final decision.'),
        supported('The referee can make a decision using information from the video assistant without going to the monitor.', 'IFAB allows the referee to rely on information from the video assistant or watch a replay on the pitch.'),
        view('If they’re still looking after a minute, I’d go with the original call.', 'This proposes a deadline for future reviews.'),
      ],
    },
    loop: {
      topic: 'Should YouTube remember one Autoplay choice across all devices?',
      comments: [
        by('Priya', view(
          'I’d love one switch for my whole account. When I stop a tutorial, I want time to try the steps before anything else starts.',
          'Priya wants the same pause for practice wherever she watches.',
        )),
        by('Felix', supported(
          'That might explain what happened to me, Priya. YouTube says a phone and a computer can have different Autoplay settings.',
          'YouTube Help gives the example of leaving Autoplay on in the mobile app and off on a computer.',
        ), 0, 0),
        by('Yuna', view(
          'I like different settings. I put a concert on the TV while I cook and let the next set play. On my phone I’m usually after one song.',
          'Yuna uses each screen for a different kind of listening.',
        )),
      ],
      samples: [
        incorrect('YouTube requires Autoplay to match on every device.', 'YouTube lets viewers choose different Autoplay settings on different devices.'),
        supported('You can cancel the next video while leaving Autoplay on.', 'YouTube describes a Cancel option at the end of a video for skipping that one automatic start.'),
        view('I’d like a “just this session” option for Autoplay.', 'This is a suggestion for a new control.'),
      ],
    },
    commute: {
      topic: 'Would you spend the bus budget on free fares or shorter waits?',
      comments: [
        by('Rafi', view(
          'I’d spend it on the late bus. When my shift ends five minutes after a departure, I have time to walk half the way home.',
          'Rafi would prioritize evening service for people leaving work.',
        )),
        by('Beth', view(
          'I get that, Rafi. My kids and I take the bus twice a day, so I’d take the free rides. Could the trial include a school route?',
          'Beth weighs the cost of several daily trips against the wait between buses.',
        ), 0),
        by('Diego', supported(
          'I’d check the transfer rules before voting. Boston’s free bus program covered routes 23, 28 and 29, but a transfer to the subway still cost money.',
          'Boston’s program made the three named routes free. The city says other MBTA services still required payment. This is a comparison with the fictional proposal.',
        ), undefined, 0),
      ],
      samples: [
        incorrect('Boston’s three-route program included free transfers to every subway line.', 'Boston’s program page says passengers still had to pay for other MBTA services.'),
        supported('Boston expanded an earlier fare-free trial on Route 28 to include two more routes.', 'Boston describes adding routes 23 and 29 to its Route 28 pilot.'),
        view('I’d ask riders how long they wait and how much they spend before choosing the routes.', 'This proposes a survey to guide the trial.'),
      ],
    },
    orbit: {
      topic: 'How would you show a full day on the space station in a short video?',
      comments: [
        by('Theo', incorrect(
          'I’d show the station going all the way around Earth once. I thought one orbit took the whole day.',
          'The International Space Station circles Earth in about 90 minutes. Many orbits fit into one day.',
        )),
        by('Ines', supported(
          'I had to do the maths, Theo. NASA gives about 90 minutes per orbit. That’s roughly 16 trips around Earth in a day.',
          'Dividing 1,440 minutes by 90 gives 16. NASA also describes about 16 sunrises and sunsets per day.',
        ), 0, 0),
        by('Ken', view(
          'Put a clock in one corner and a little tally in the other. I’d love to see how many sunsets go by while I’m sitting in class.',
          'Ken suggests pairing the view from orbit with familiar times on Earth.',
        )),
      ],
      samples: [
        incorrect('One orbit of the International Space Station takes about 12 hours.', 'NASA gives an orbital period of about an hour and a half.'),
        supported('The crew can see about 16 sunrises as well as 16 sunsets in a day.', 'NASA describes both events happening about 16 times in a typical 24-hour period.'),
        view('I’d show one sunset at normal speed before speeding up the rest.', 'This is a preference about editing the footage.'),
      ],
    },
    track: {
      topic: 'Which 400 m race is more exciting to watch, indoors or outdoors?',
      comments: [
        by('Cleo', view(
          'Indoors for me. I want to hear the crowd lift as the runners come past and know there’s still a whole lap to go.',
          'Cleo likes watching the runners pass the stands twice.',
        )),
        by('Miles', view(
          'I’d go outdoors, Cleo. From the top row I can follow one runner the whole way round. I always pick someone in an outside lane.',
          'Miles values the view of the full outdoor oval.',
        ), 0),
        by('Nora', supported(
          'I’m making a watch list of old outdoor finals. The women’s Olympic 400 m goes back to 1964.',
          'World Athletics dates the first women’s Olympic 400 m to 1964.',
        ), undefined, 0),
      ],
      samples: [
        incorrect('An indoor 400 m race takes four laps on a standard 200 m track.', 'Four laps would cover 800 metres. Two laps cover 400.'),
        supported('The men’s 400 m was part of the first modern Olympics in 1896.', 'World Athletics records the event at every modern Olympics since 1896.'),
        view('I’d sit by the finish line indoors so I could cheer twice.', 'This is a spectator’s choice of seat.'),
      ],
    },
    labels: {
      topic: 'Which photo edits deserve a label on social media?',
      comments: [
        by('Alba', view(
          'If I’m saving a spot to take my own sunset photo, I want to know whether those clouds were ever there.',
          'Alba uses photos to plan trips and wants disclosure when the scene changes.',
        )),
        by('Jin', supported(
          'There’s a useful distinction here, Alba. Photoshop lets you bring in a sky from your own photos as well as pick one of its presets.',
          'Adobe’s Sky Replacement instructions offer a choice between preset skies and adding your own.',
        ), 0, 0),
        by('Robyn', view(
          'For my collages I’d post the original frames on the next slide. I’d rather show how I made the picture than stick “edited” over it.',
          'Robyn prefers showing the editing process to adding a label.',
          'What would someone learn from the first slide alone?',
        )),
      ],
      samples: [
        incorrect('Photoshop only lets you choose a replacement sky from its presets.', 'Adobe also lets photographers add a sky of their own.'),
        supported('Photoshop’s Sky Replacement tool lets you adjust the brightness of the new sky.', 'Adobe lists a brightness control specifically for the replacement sky.'),
        view('I’d use “sky replaced” because “edited” could mean almost anything.', 'This suggests more specific wording for a disclosure.'),
      ],
    },
    ballot: {
      topic: 'Which voting hours would work for the widest range of schedules?',
      comments: [
        by('Laila', view(
          'Saturday would work for me. I could take my daughter along without rushing from school pickup to the polling place.',
          'Laila is weighing the vote against her weekday childcare routine.',
        )),
        by('Ash', view(
          'Saturday is my busiest shift at the café, Laila. I’d take a choice of two evenings over a whole weekend day.',
          'Ash prefers more than one chance to fit voting around work.',
        ), 0),
        by('Ben', supported(
          'The Australian timetable is worth a look. Eligible voters could vote early from 22 April, ahead of the 3 May election.',
          'The Australian Electoral Commission lists 22 April as the start of early voting for eligible voters in the 2025 federal election.',
        ), 1, 0),
      ],
      samples: [
        incorrect('In Australia’s 2025 federal election everyone had to wait until 3 May to vote.', 'The election timetable allowed eligible voters to cast an early vote from 22 April.'),
        supported('Australia’s 2025 federal election timetable included mobile polling teams for remote areas.', 'The commission lists remote areas among the places its mobile polling teams visit.'),
        view('I’d prefer a choice of weekday and weekend slots.', 'This is a preference about access to voting.'),
      ],
    },
    timing: {
      topic: 'Would you save your hardest study session for morning or night?',
      comments: [
        by('Kei', view(
          'After dinner. My flatmate and I take turns explaining the one thing from class that still makes no sense to us.',
          'Kei values having a study partner available in the evening.',
        )),
        by('Eva', view(
          'Can I borrow that idea for breakfast, Kei? By dinner I can barely bring myself to open my notebook.',
          'Eva likes the same study method at a different time of day.',
        ), 0),
        by('Malik', supported(
          'I’m trying to plan my week first. The study guide I found recommends spreading practice out and coming back to earlier material.',
          'The Institute of Education Sciences recommends spacing learning over time. That leaves the choice of morning or evening open.',
        ), undefined, 0),
      ],
      samples: [
        incorrect('The study guide Malik linked recommends covering each topic once and never revisiting it.', 'The guide recommends returning to important material after a delay.'),
        supported('The guide suggests using quizzes to identify what still needs work.', 'The study guide recommends tests and quizzes to help learners decide where to spend their study time.'),
        view('I’d save mornings for writing and evenings for a quick review.', 'This describes a personal study routine.'),
      ],
    },
  }

  function threadFor(result) {
    const id = result?.id
    return typeof id === 'string' && Object.hasOwn(threads, id) ? threads[id] : null
  }

  function checkFor(result, statement) {
    const { check } = statement
    const references = result.replySources || result.sources
    const sources = check.verdict === 'opinion' || !Array.isArray(references)
      ? []
      : references.map(({ title, url }) => ({
          // Election officials explain reporting procedures. The example numbers are invented.
          title: result.id === 'share' ? 'Counting background · ' + title : title,
          url,
        }))
    return { ...check, sources }
  }

  function examples(result) {
    const thread = threadFor(result)
    if (!thread) return { topic: result?.claim || '', comments: [], samples: [] }
    return {
      topic: thread.topic,
      comments: thread.comments.map(item => ({
        ...item, source: (result.replySources || result.sources)?.[item.sourceIndex]?.url, check: checkFor(result, item),
      })),
      samples: thread.samples.map(item => item.text),
    }
  }

  const {normalized, personalAttack} = globalThis.DebateChecks
  function assess(result, text) {
    if (typeof text !== 'string') return null
    const value = normalized(text)
    if (personalAttack(text)) {
      return {
        verdict: 'opinion', personalAttack: true, sources: [],
        summary: 'This insults the person without addressing their point.',
        prompt: 'Which part do you disagree with, and what evidence would help explain why?',
      }
    }
    const thread = threadFor(result)
    if (!thread) return null
    const match = [...thread.samples, ...thread.comments].find(item => normalized(item.text) === value)
    return match ? checkFor(result, match) : null
  }

  // Sample engagement belongs to fictional readers. Each preview can contribute
  // one vote and one source request independently of these starting numbers.
  const tally = (up, down, requests = 0) => ({ up, down, requests })
  const demoReactions = {
    count: [tally(12, 8, 6), tally(20, 2), tally(13, 1, 1)],
    share: [tally(14, 7, 3), tally(25, 2), tally(19, 3)],
    messi: [tally(35, 7, 2), tally(28, 9, 1), tally(8, 13, 7)],
    fuji: [tally(8, 3, 4), tally(12, 1), tally(15, 2)],
    bath: [tally(6, 3, 2), tally(11, 1)],
    moon: [tally(6, 4, 3), tally(9, 0), tally(7, 1)],
    tea: [tally(12, 1), tally(8, 2), tally(11, 2)],
    x: [tally(8, 4, 1), tally(15, 2), tally(9, 1)],
    onsen: [tally(24, 3), tally(17, 4), tally(21, 1)],
    phones: [tally(26, 7), tally(23, 3), tally(19, 2)],
    var: [tally(17, 9, 4), tally(32, 3), tally(25, 1)],
    loop: [tally(24, 5), tally(31, 2), tally(18, 4)],
    commute: [tally(29, 4), tally(27, 6), tally(21, 1)],
    orbit: [tally(6, 5, 3), tally(26, 1), tally(17, 2)],
    track: [tally(19, 2), tally(23, 3), tally(15, 1)],
    labels: [tally(34, 6), tally(22, 2), tally(27, 3)],
    ballot: [tally(16, 3), tally(30, 4), tally(25, 1)],
    timing: [tally(28, 5), tally(24, 2), tally(20, 1)],
  }
  globalThis.DebateChecks = Object.freeze({ examples, assess, personalAttack, demoReactions })
})()
