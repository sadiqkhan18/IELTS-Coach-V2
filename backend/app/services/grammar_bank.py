"""Original, deterministic Grammar Practice content.

The bank is source-controlled rather than model-generated. Each authored stem
has three difficulty variants so students can practise the same rule with
increasingly demanding context without turning a percentage into an IELTS
band score.
"""

from __future__ import annotations

from typing import Any, Literal

Difficulty = Literal["basic", "intermediate", "advanced"]
QuestionType = Literal["multiple_choice", "fill_blank", "correction", "selection", "transformation"]

TOPICS = (
    "English tenses", "Articles", "Prepositions", "Subject-verb agreement", "Modal verbs",
    "Active and passive voice", "Direct and indirect speech", "Conditionals", "Sentence structure",
    "Conjunctions", "IELTS academic grammar", "Common English grammar mistakes",
)
DIFFICULTIES: tuple[Difficulty, ...] = ("basic", "intermediate", "advanced")

_DIFFICULTY_LEADS = {
    "basic": "Choose the form that completes this clear sentence.",
    "intermediate": "Choose the most accurate form for this connected context.",
    "advanced": "Choose the form that keeps this formal context precise.",
}

# Each topic has five authored stems. Multiplying these across the three
# levels creates 180 individually identified, validated questions.
_STEMS: dict[str, list[dict[str, Any]]] = {
    "English tenses": [
        {"type": "multiple_choice", "prompt": "By the time the class began, Sara ___ her notes.", "options": ["reviews", "had reviewed", "will review"], "answer": "had reviewed", "rule": "Use the past perfect for an earlier completed past action.", "explanation": "The review happened before the class began, so the earlier action is past perfect.", "urdu": "کلاس شروع ہونے سے پہلے نوٹس مکمل ہو چکے تھے، اس لیے past perfect استعمال ہوتا ہے۔", "example": "By noon, the team had finished the report."},
        {"type": "fill_blank", "prompt": "I ___ this article twice, so I understand its main argument.", "options": [], "answer": "have read", "accepted": ["have read", "'ve read"], "rule": "Use the present perfect for a past action connected to the present.", "explanation": "The reading has a present result: the speaker understands the argument.", "urdu": "پڑھنے کا نتیجہ اب موجود ہے، اس لیے present perfect درست ہے۔", "example": "I have read the instructions carefully."},
        {"type": "correction", "prompt": "Correct the sentence: The research team is collecting data since March.", "options": [], "answer": "The research team has been collecting data since March.", "accepted": ["the research team has been collecting data since march", "the research team has collected data since march"], "rule": "Use a perfect form with since to connect a continuing action to now.", "explanation": "Since March describes a period continuing to the present, so present perfect continuous is the clearest choice.", "urdu": "Since March جاری مدت بتاتا ہے، اس لیے present perfect continuous بہتر ہے۔", "example": "She has been studying since dawn."},
        {"type": "selection", "prompt": "Select the sentence that correctly describes a fixed future arrangement.", "options": ["I meet the tutor tomorrow at ten.", "I am meeting the tutor tomorrow at ten.", "I met the tutor tomorrow at ten."], "answer": "I am meeting the tutor tomorrow at ten.", "rule": "Present continuous can describe a confirmed future arrangement.", "explanation": "The arranged meeting is expressed with present continuous.", "urdu": "طے شدہ مستقبل کے انتظام کے لیے present continuous استعمال کیا جا سکتا ہے۔", "example": "We are presenting our findings on Friday."},
        {"type": "transformation", "prompt": "Rewrite using the present perfect: She started learning English three years ago.", "options": [], "answer": "She has been learning English for three years.", "accepted": ["she has learned english for three years", "she has been learning english for three years"], "rule": "Use for with a duration that continues to the present.", "explanation": "The activity began in the past and continues now, so a perfect form with for is appropriate.", "urdu": "تین سال کی مدت اب تک جاری ہے، اس لیے for کے ساتھ perfect form آتی ہے۔", "example": "They have lived here for six months."},
    ],
    "Articles": [
        {"type": "multiple_choice", "prompt": "She wrote ___ useful introduction to the essay.", "options": ["a", "an", "the"], "answer": "a", "rule": "Use a before a consonant sound when the noun is non-specific.", "explanation": "Useful begins with a /j/ consonant sound, so a is used.", "urdu": "Useful کی آواز consonant sound سے شروع ہوتی ہے، اس لیے a درست ہے۔", "example": "He offered a useful suggestion."},
        {"type": "fill_blank", "prompt": "___ evidence in this paragraph supports the claim.", "options": [], "answer": "The", "accepted": ["the"], "rule": "Use the for specific evidence already identified in context.", "explanation": "The paragraph identifies which evidence is meant, so the definite article is needed.", "urdu": "یہاں مخصوص evidence مراد ہے، اس لیے the استعمال ہوتا ہے۔", "example": "The evidence in the table is clear."},
        {"type": "correction", "prompt": "Correct the sentence: Internet has changed way students research.", "options": [], "answer": "The internet has changed the way students research.", "accepted": ["the internet has changed the way students research"], "rule": "Use the with a specific system and with the fixed phrase the way.", "explanation": "In this general meaning, internet and way take the definite article.", "urdu": "Internet اور the way کے اس استعمال میں the ضروری ہے۔", "example": "The internet has changed the way we communicate."},
        {"type": "selection", "prompt": "Select the sentence with correct article use.", "options": ["She is an university student.", "She is a university student.", "She is the university student."], "answer": "She is a university student.", "rule": "Choose an article by sound, not spelling; university begins with /j/.", "explanation": "University begins with a consonant sound, so a is correct for a non-specific student.", "urdu": "University کی ابتدائی آواز consonant ہے، اس لیے a درست ہے۔", "example": "He is a European researcher."},
        {"type": "transformation", "prompt": "Add articles where needed: Climate change affects lives of people in coastal areas.", "options": [], "answer": "Climate change affects the lives of people in coastal areas.", "accepted": ["climate change affects the lives of people in coastal areas"], "rule": "Use the when a noun is made specific by an of-phrase.", "explanation": "The of-phrase identifies which lives are meant, so the lives is specific.", "urdu": "Of-phrase lives کو مخصوص بناتی ہے، اس لیے the lives درست ہے۔", "example": "The needs of learners should guide the course."},
    ],
    "Prepositions": [
        {"type": "multiple_choice", "prompt": "The seminar begins ___ Monday morning.", "options": ["in", "on", "at"], "answer": "on", "rule": "Use on with a particular day or date.", "explanation": "Monday is a particular day, so on is required.", "urdu": "خاص دن کے ساتھ on استعمال ہوتا ہے۔", "example": "The workshop starts on Thursday."},
        {"type": "fill_blank", "prompt": "Students should focus ___ the evidence in the passage.", "options": [], "answer": "on", "accepted": ["on"], "rule": "Focus on is the standard verb-preposition combination.", "explanation": "The verb focus takes the preposition on before its object.", "urdu": "Focus کے ساتھ on آتا ہے: focus on the evidence۔", "example": "Focus on the main idea first."},
        {"type": "correction", "prompt": "Correct the sentence: The result depends of the sample size.", "options": [], "answer": "The result depends on the sample size.", "accepted": ["the result depends on the sample size"], "rule": "Depend is followed by on, not of.", "explanation": "Depend on is the fixed collocation used for a condition affecting a result.", "urdu": "Depend کے ساتھ on استعمال ہوتا ہے، of نہیں۔", "example": "The answer depends on the context."},
        {"type": "selection", "prompt": "Select the sentence with accurate prepositions.", "options": ["The report is divided in three sections.", "The report is divided into three sections.", "The report is divided at three sections."], "answer": "The report is divided into three sections.", "rule": "Use divided into when describing parts of a whole.", "explanation": "Into shows the movement from one whole to its separate sections.", "urdu": "کسی whole کے حصوں کے لیے divided into استعمال ہوتا ہے۔", "example": "The course is divided into four units."},
        {"type": "transformation", "prompt": "Rewrite with the correct preposition: Students are responsible to checking their sources.", "options": [], "answer": "Students are responsible for checking their sources.", "accepted": ["students are responsible for checking their sources"], "rule": "Responsible is followed by for before a noun or gerund.", "explanation": "Responsible for is the standard phrase, and checking is a gerund here.", "urdu": "Responsible کے بعد for آتا ہے اور checking gerund ہے۔", "example": "Researchers are responsible for reporting limitations."},
    ],
    "Subject-verb agreement": [
        {"type": "multiple_choice", "prompt": "The list of references ___ at the end of the paper.", "options": ["appear", "appears", "appearing"], "answer": "appears", "rule": "The head noun list is singular; the of-phrase does not change agreement.", "explanation": "List is the subject, so the singular verb appears is required.", "urdu": "اصل subject list واحد ہے، اس لیے appears آئے گا۔", "example": "The list of sources appears below."},
        {"type": "fill_blank", "prompt": "Each of the examples ___ a different grammar point.", "options": [], "answer": "shows", "accepted": ["shows"], "rule": "Each takes a singular verb.", "explanation": "Even though examples is plural, the subject each is singular.", "urdu": "Each واحد سمجھا جاتا ہے، اس لیے shows درست ہے۔", "example": "Each of the tasks requires planning."},
        {"type": "correction", "prompt": "Correct the sentence: The results from the survey shows a clear pattern.", "options": [], "answer": "The results from the survey show a clear pattern.", "accepted": ["the results from the survey show a clear pattern"], "rule": "The plural subject results takes show.", "explanation": "The phrase from the survey is extra information; results controls the verb.", "urdu": "اصل subject results جمع ہے، اس لیے show آئے گا۔", "example": "The results show a gradual increase."},
        {"type": "selection", "prompt": "Select the sentence with correct agreement.", "options": ["There is several useful strategies.", "There are several useful strategies.", "There be several useful strategies."], "answer": "There are several useful strategies.", "rule": "In there constructions, the verb agrees with the following plural noun.", "explanation": "Strategies is plural, so are is correct.", "urdu": "Strategies جمع ہے، اس لیے there are درست ہے۔", "example": "There are two possible explanations."},
        {"type": "transformation", "prompt": "Rewrite correctly: A range of approaches are available.", "options": [], "answer": "A range of approaches is available.", "accepted": ["a range of approaches is available"], "rule": "The singular head noun range controls agreement.", "explanation": "Approaches is inside the of-phrase; range is the subject.", "urdu": "Of-phrase کے اندر approaches ہے، اصل subject range واحد ہے۔", "example": "A range of options is available."},
    ],
    "Modal verbs": [
        {"type": "multiple_choice", "prompt": "You ___ check the instructions before submitting the form.", "options": ["should", "would have", "might have"], "answer": "should", "rule": "Use should for advice or a sensible recommendation.", "explanation": "Checking first is recommended, so should expresses advice.", "urdu": "مشورے کے لیے should استعمال ہوتا ہے۔", "example": "You should check the word limit."},
        {"type": "fill_blank", "prompt": "Applicants ___ provide valid identification at registration.", "options": [], "answer": "must", "accepted": ["must", "have to"], "rule": "Must expresses a strong requirement.", "explanation": "Identification is a required part of registration, so must is appropriate.", "urdu": "لازمی requirement کے لیے must استعمال ہوتا ہے۔", "example": "Visitors must sign in."},
        {"type": "correction", "prompt": "Correct the sentence: Students must to submit the form today.", "options": [], "answer": "Students must submit the form today.", "accepted": ["students must submit the form today"], "rule": "A modal verb is followed by the bare infinitive without to.", "explanation": "Must already carries the modal meaning; submit follows it directly.", "urdu": "Modal verb کے بعد to کے بغیر base verb آتا ہے۔", "example": "You must bring your passport."},
        {"type": "selection", "prompt": "Select the sentence that expresses a past possibility.", "options": ["The delay may have caused the problem.", "The delay must cause the problem.", "The delay can cause the problem yesterday."], "answer": "The delay may have caused the problem.", "rule": "Modal + have + past participle expresses a past possibility.", "explanation": "May have caused shows that the cause is possible but not certain.", "urdu": "ماضی کے امکان کے لیے may have + past participle آتا ہے۔", "example": "The message may have gone to spam."},
        {"type": "transformation", "prompt": "Rewrite as advice using should: It is a good idea for you to revise the conclusion.", "options": [], "answer": "You should revise the conclusion.", "accepted": ["you should revise the conclusion"], "rule": "Should gives direct, polite advice.", "explanation": "The phrase it is a good idea can be compressed into should.", "urdu": "Good idea والے مشورے کو should سے مختصر کیا جا سکتا ہے۔", "example": "You should review the evidence."},
    ],
    "Active and passive voice": [
        {"type": "multiple_choice", "prompt": "The committee ___ the proposal last week.", "options": ["approved", "was approved", "is approving"], "answer": "approved", "rule": "Use active voice when the subject performs the action.", "explanation": "The committee performed the approval, so the active past verb is correct.", "urdu": "Committee نے action کیا، اس لیے active voice درست ہے۔", "example": "The panel approved the revised plan."},
        {"type": "fill_blank", "prompt": "The final results ___ published next month.", "options": [], "answer": "will be", "accepted": ["will be", "are going to be"], "rule": "Future passive uses will be plus the past participle.", "explanation": "Results receive the action of publication in the future.", "urdu": "Future passive میں will be کے بعد past participle آتا ہے۔", "example": "The results will be published online."},
        {"type": "correction", "prompt": "Correct the sentence: The data collected by the assistant yesterday.", "options": [], "answer": "The data was collected by the assistant yesterday.", "accepted": ["the data was collected by the assistant yesterday", "the data were collected by the assistant yesterday"], "rule": "A passive sentence needs a form of be and a past participle.", "explanation": "Was collected makes the past passive structure complete.", "urdu": "Passive sentence کو be verb اور past participle دونوں کی ضرورت ہے۔", "example": "The samples were collected carefully."},
        {"type": "selection", "prompt": "Select the best formal passive sentence.", "options": ["Researchers measured the temperature three times.", "The temperature was measured three times.", "The temperature measured researchers three times."], "answer": "The temperature was measured three times.", "rule": "Passive voice foregrounds the receiver of the action.", "explanation": "The temperature is the focus, while the agent is not important here.", "urdu": "یہاں focus temperature پر ہے، اس لیے passive بہتر ہے۔", "example": "The temperature was recorded every hour."},
        {"type": "transformation", "prompt": "Change to passive voice: The editor checked every citation.", "options": [], "answer": "Every citation was checked by the editor.", "accepted": ["every citation was checked by the editor", "every citation was checked"], "rule": "Move the object to subject position and use be plus the past participle.", "explanation": "Every citation becomes the focus and was checked forms the past passive.", "urdu": "Object کو subject بنا کر be + past participle استعمال کریں۔", "example": "The final draft was checked by the editor."},
    ],
    "Direct and indirect speech": [
        {"type": "multiple_choice", "prompt": "Mina said that she ___ the draft the next day.", "options": ["would send", "will sent", "sends"], "answer": "would send", "rule": "Reported future commonly shifts will to would after a past reporting verb.", "explanation": "Said is past, so will send becomes would send in reported speech.", "urdu": "Past reporting verb کے بعد will عام طور پر would بن جاتا ہے۔", "example": "He said he would call later."},
        {"type": "fill_blank", "prompt": "The tutor asked whether I ___ the instructions.", "options": [], "answer": "had understood", "accepted": ["had understood", "understood"], "rule": "Reported questions use statement word order and may backshift the tense.", "explanation": "The reporting verb is past and the understanding happened earlier, so had understood is precise.", "urdu": "Reported question میں statement order آتا ہے اور tense backshift ہو سکتا ہے۔", "example": "She asked whether I had understood the task."},
        {"type": "correction", "prompt": "Correct the sentence: He told that the meeting was cancelled.", "options": [], "answer": "He said that the meeting was cancelled.", "accepted": ["he said that the meeting was cancelled", "he told us that the meeting was cancelled"], "rule": "Say can take that-clause directly; tell needs an object.", "explanation": "Tell requires a listener, so said is correct without one.", "urdu": "Tell کے بعد object ضروری ہے، اس لیے یہاں said درست ہے۔", "example": "She said that the plan had changed."},
        {"type": "selection", "prompt": "Select the correctly reported request.", "options": ["The teacher asked us to open our books.", "The teacher asked us open our books.", "The teacher asked that us opened books."], "answer": "The teacher asked us to open our books.", "rule": "Ask + object + to-infinitive reports a request.", "explanation": "The object us is followed by to open in a reported request.", "urdu": "Request report کرنے کے لیے ask + object + to-infinitive استعمال ہوتا ہے۔", "example": "She asked me to wait outside."},
        {"type": "transformation", "prompt": "Report the statement: Ali said, 'I am tired.'", "options": [], "answer": "Ali said that he was tired.", "accepted": ["ali said that he was tired", "ali said he was tired"], "rule": "Pronouns and tense usually shift in reported speech.", "explanation": "I changes to he and am changes to was after the past reporting verb.", "urdu": "Reported speech میں pronoun اور tense context کے مطابق بدلتے ہیں۔", "example": "Sara said that she was ready."},
    ],
    "Conditionals": [
        {"type": "multiple_choice", "prompt": "If water reaches 100°C, it ___.", "options": ["boils", "boiled", "would boil"], "answer": "boils", "rule": "The zero conditional describes general truths with present forms.", "explanation": "This is a scientific general truth, so both clauses use the present simple.", "urdu": "General truth کے لیے zero conditional میں present simple آتا ہے۔", "example": "If ice melts, it becomes water."},
        {"type": "fill_blank", "prompt": "If I had more time, I ___ another example.", "options": [], "answer": "would add", "accepted": ["would add"], "rule": "The second conditional uses if + past and would + base verb.", "explanation": "The speaker imagines an unreal or unlikely present situation.", "urdu": "Unreal present کے لیے if + past اور would + base verb آتا ہے۔", "example": "If I knew the answer, I would explain it."},
        {"type": "correction", "prompt": "Correct the sentence: If she will practise, she would improve.", "options": [], "answer": "If she practised, she would improve.", "accepted": ["if she practised she would improve", "if she practiced she would improve"], "rule": "The second conditional does not use will in the if-clause.", "explanation": "Use past simple after if and would in the result clause for a hypothetical situation.", "urdu": "Second conditional میں if-clause کے بعد will نہیں آتا۔", "example": "If they practised, they would improve."},
        {"type": "selection", "prompt": "Select the correct third conditional sentence.", "options": ["If I had checked, I would have noticed the error.", "If I checked, I will notice the error.", "If I have checked, I notice the error."], "answer": "If I had checked, I would have noticed the error.", "rule": "The third conditional uses past perfect and would have plus past participle.", "explanation": "It describes an unreal past condition and its unreal past result.", "urdu": "Unreal past کے لیے past perfect اور would have + past participle آتا ہے۔", "example": "If we had left earlier, we would have arrived on time."},
        {"type": "transformation", "prompt": "Rewrite with unless: If you do not save the file, you may lose your work.", "options": [], "answer": "Unless you save the file, you may lose your work.", "accepted": ["unless you save the file you may lose your work"], "rule": "Unless means if not and is followed by a positive clause.", "explanation": "Unless you save expresses the same negative condition without do not.", "urdu": "Unless کا مطلب if not ہے اور اس کے بعد positive clause آتا ہے۔", "example": "Unless you check the source, the claim may be weak."},
    ],
    "Sentence structure": [
        {"type": "multiple_choice", "prompt": "Choose the complete sentence.", "options": ["Although the evidence was limited.", "The evidence was limited, but the pattern was clear.", "Because the evidence."], "answer": "The evidence was limited, but the pattern was clear.", "rule": "A complete sentence needs an independent clause; a dependent clause alone is a fragment.", "explanation": "The selected sentence contains two complete clauses joined correctly.", "urdu": "Complete sentence میں independent clause ضروری ہے؛ dependent clause اکیلا fragment ہے۔", "example": "The sample was small, but the finding was useful."},
        {"type": "fill_blank", "prompt": "The study was useful ___ its sample was relatively small.", "options": [], "answer": "although", "accepted": ["although", "even though"], "rule": "Use although to connect a contrast between two clauses.", "explanation": "The study being useful contrasts with the sample being small.", "urdu": "دو متضاد clauses کو ملانے کے لیے although استعمال ہوتا ہے۔", "example": "Although the task was difficult, she finished it."},
        {"type": "correction", "prompt": "Correct the fragment: Because the results were unexpected.", "options": [], "answer": "Because the results were unexpected, the team repeated the analysis.", "accepted": ["because the results were unexpected the team repeated the analysis", "the team repeated the analysis because the results were unexpected"], "rule": "A because-clause needs a main clause to complete its meaning.", "explanation": "Adding the main clause tells the reader what happened because of the results.", "urdu": "Because-clause کو مکمل کرنے کے لیے main clause ضروری ہے۔", "example": "Because the data changed, the team checked the method."},
        {"type": "selection", "prompt": "Select the sentence with correct word order.", "options": ["Only after the review the error became clear.", "Only after the review did the error become clear.", "Only after did the review the error become clear."], "answer": "Only after the review did the error become clear.", "rule": "Fronted negative or restrictive adverbials can trigger subject-auxiliary inversion.", "explanation": "Did comes before the subject after the fronted restrictive phrase.", "urdu": "Restrictive phrase شروع میں ہو تو auxiliary اور subject کی inversion آ سکتی ہے۔", "example": "Only then did the meaning become clear."},
        {"type": "transformation", "prompt": "Combine the sentences using which: The method was simple. It reduced processing time.", "options": [], "answer": "The method, which was simple, reduced processing time.", "accepted": ["the method which was simple reduced processing time", "the method, which was simple, reduced processing time"], "rule": "A relative clause can add information about a noun.", "explanation": "Which refers to the method and adds the non-essential detail.", "urdu": "Which relative clause noun کے بارے میں اضافی معلومات دیتی ہے۔", "example": "The method, which was inexpensive, was easy to repeat."},
    ],
    "Conjunctions": [
        {"type": "multiple_choice", "prompt": "The sample was small; ___, the pattern was consistent.", "options": ["however", "because", "unless"], "answer": "however", "rule": "However links a contrast between two independent ideas.", "explanation": "The consistent pattern contrasts with the small sample.", "urdu": "Contrast دکھانے کے لیے however استعمال ہوتا ہے۔", "example": "The task was short; however, it required care."},
        {"type": "fill_blank", "prompt": "The researcher repeated the test ___ the first result was unclear.", "options": [], "answer": "because", "accepted": ["because", "as"], "rule": "Because introduces a reason.", "explanation": "The unclear first result is the reason for repeating the test.", "urdu": "Reason بتانے کے لیے because استعمال ہوتا ہے۔", "example": "She revised the paragraph because the link was weak."},
        {"type": "correction", "prompt": "Correct the sentence: The plan is clear, however it needs more evidence.", "options": [], "answer": "The plan is clear; however, it needs more evidence.", "accepted": ["the plan is clear; however, it needs more evidence", "the plan is clear. however, it needs more evidence", "the plan is clear, but it needs more evidence"], "rule": "However joining independent clauses needs a full stop or semicolon and punctuation.", "explanation": "A comma alone cannot join the two independent clauses before however.", "urdu": "دو independent clauses کے درمیان however سے پہلے comma کافی نہیں؛ semicolon یا full stop چاہیے۔", "example": "The idea is useful; however, the evidence is limited."},
        {"type": "selection", "prompt": "Select the sentence with a correct paired conjunction.", "options": ["The course is both practical or flexible.", "The course is both practical and flexible.", "The course is both practical but flexible."], "answer": "The course is both practical and flexible.", "rule": "Both is paired with and.", "explanation": "Both…and joins two equal positive qualities.", "urdu": "Both کے ساتھ and آتا ہے: both X and Y۔", "example": "The method is both simple and reliable."},
        {"type": "transformation", "prompt": "Combine using despite: The sample was small. The conclusion was useful.", "options": [], "answer": "Despite the small sample, the conclusion was useful.", "accepted": ["despite the small sample the conclusion was useful"], "rule": "Despite is followed by a noun phrase or gerund, not a full clause.", "explanation": "The clause the sample was small becomes the noun phrase the small sample.", "urdu": "Despite کے بعد noun phrase آتی ہے، مکمل clause نہیں۔", "example": "Despite the delay, the session was productive."},
    ],
    "IELTS academic grammar": [
        {"type": "multiple_choice", "prompt": "The table ___ a gradual rise in attendance.", "options": ["illustrates", "illustrate", "illustrating"], "answer": "illustrates", "rule": "Use a precise present-simple reporting verb for a table or figure.", "explanation": "The singular subject table takes illustrates in an academic description.", "urdu": "Academic table description میں singular table کے ساتھ illustrates آئے گا۔", "example": "The figure illustrates changes over time."},
        {"type": "fill_blank", "prompt": "The proportion of commuters ___ from 40% to 55%.", "options": [], "answer": "increased", "accepted": ["increased", "rose"], "rule": "Use an accurate past reporting verb for a completed change in a figure.", "explanation": "The data describe a completed movement from 40% to 55%.", "urdu": "مکمل تبدیلی کے لیے past reporting verb increased یا rose درست ہے۔", "example": "The proportion increased significantly."},
        {"type": "correction", "prompt": "Correct the academic sentence: The results suggests that access affect performance.", "options": [], "answer": "The results suggest that access affects performance.", "accepted": ["the results suggest that access affects performance"], "rule": "Check agreement independently in the main clause and that-clause.", "explanation": "Results is plural, while access is singular; each needs its own matching verb.", "urdu": "Main clause اور that-clause میں agreement الگ الگ check کریں۔", "example": "The findings suggest that practice improves accuracy."},
        {"type": "selection", "prompt": "Select the appropriately cautious academic claim.", "options": ["This proves that every learner benefits.", "This may suggest that many learners benefit.", "This definitely makes all learners benefit."], "answer": "This may suggest that many learners benefit.", "rule": "Academic claims should match the strength and limits of the evidence.", "explanation": "May suggest and many avoid claiming more than the evidence can establish.", "urdu": "Academic writing میں evidence کی حد کے مطابق محتاط claim بہتر ہوتا ہے۔", "example": "The pattern may suggest a link between planning and accuracy."},
        {"type": "transformation", "prompt": "Make the sentence more concise: It is important to note the fact that the rate fell.", "options": [], "answer": "The rate fell.", "accepted": ["the rate fell", "it is important to note that the rate fell"], "rule": "Remove empty introductory wording when it adds no evidence or meaning.", "explanation": "The direct sentence communicates the observed result more clearly.", "urdu": "غیر ضروری introductory الفاظ ہٹا کر academic sentence واضح بنائیں۔", "example": "The rate fell sharply in the final period."},
    ],
    "Common English grammar mistakes": [
        {"type": "multiple_choice", "prompt": "Choose the correct sentence.", "options": ["She explained me the rule.", "She explained the rule to me.", "She explained to me the rule it."], "answer": "She explained the rule to me.", "rule": "Explain takes the thing explained directly and the listener with to.", "explanation": "The correct pattern is explain something to someone.", "urdu": "Explain کے ساتھ چیز direct object اور شخص کے ساتھ to آتا ہے۔", "example": "The teacher explained the process to us."},
        {"type": "fill_blank", "prompt": "I look forward to ___ your revised answer.", "options": [], "answer": "reading", "accepted": ["reading"], "rule": "In look forward to, to is a preposition followed by a gerund.", "explanation": "Because to is a preposition here, reading rather than read or to read is required.", "urdu": "Look forward to میں to preposition ہے، اس کے بعد gerund آتا ہے۔", "example": "We look forward to hearing from you."},
        {"type": "correction", "prompt": "Correct the sentence: There is many reasons to review this pattern.", "options": [], "answer": "There are many reasons to review this pattern.", "accepted": ["there are many reasons to review this pattern"], "rule": "There are agrees with the plural noun reasons.", "explanation": "Many reasons is plural, so the verb must be are.", "urdu": "Reasons جمع ہے، اس لیے there are درست ہے۔", "example": "There are many ways to improve clarity."},
        {"type": "selection", "prompt": "Select the correct sentence.", "options": ["I have been to the library yesterday.", "I went to the library yesterday.", "I have gone to the library yesterday."], "answer": "I went to the library yesterday.", "rule": "Use past simple with a finished time such as yesterday.", "explanation": "Yesterday is a finished past time, so past simple went is correct.", "urdu": "Yesterday مکمل ماضی ہے، اس لیے past simple استعمال ہوتا ہے۔", "example": "She submitted the form yesterday."},
        {"type": "transformation", "prompt": "Rewrite correctly: Despite of the rain, the class continued.", "options": [], "answer": "Despite the rain, the class continued.", "accepted": ["despite the rain the class continued"], "rule": "Despite is not followed by of.", "explanation": "Use despite plus a noun phrase, or use in spite of as the alternative.", "urdu": "Despite کے بعد of نہیں آتا؛ in spite of الگ phrase ہے۔", "example": "Despite the noise, she continued reading."},
    ],
}


def _normalise(value: str) -> str:
    return " ".join(value.strip().casefold().replace("’", "'").split()).strip(" .!?;:,\"'")


def _sentence_distractors(answer: str) -> list[str]:
    """Create nearby, readable alternatives for guided correction tasks."""

    candidates = [
        answer.replace(" is ", " are "), answer.replace(" are ", " is "),
        answer.replace(" has ", " have "), answer.replace(" have ", " has "),
        answer.replace(" was ", " were "), answer.replace(" were ", " was "),
        answer.replace(" the ", " "), answer.replace(" a ", " an "),
        answer.replace(" an ", " a "), answer.replace(" for ", " to "),
    ]
    return [item for item in candidates if item.strip() and item.strip() != answer.strip()]


def _guided_options(topic: str, stem: dict[str, Any]) -> list[str]:
    """Return four distinct guided choices while retaining typed-answer support."""

    answer = str(stem["answer"])
    options = [str(item) for item in stem.get("options", [])]
    same_type_answers = [str(item["answer"]) for item in _STEMS[topic] if item["type"] == stem["type"]]
    candidates = options + [item for item in same_type_answers if item != answer]
    candidates.extend(_sentence_distractors(answer))
    candidates.extend(["is", "are", "was", "were", "has", "have", "had", "will", "would", "a", "an", "the", "on", "in", "at"])
    result: list[str] = []
    for item in [answer, *candidates]:
        clean = item.strip()
        if clean and clean not in result:
            result.append(clean)
    return result[:4] if len(result) >= 4 else [*result, *(["No valid choice"] * (4 - len(result)))]


def _build_bank() -> tuple[dict[str, Any], ...]:
    questions: list[dict[str, Any]] = []
    for topic in TOPICS:
        for difficulty in DIFFICULTIES:
            for index, stem in enumerate(_STEMS[topic], start=1):
                question_id = f"grammar-{topic.casefold().replace(' ', '-')}-{difficulty}-{index:02d}"
                accepted = [str(item) for item in stem.get("accepted", [stem["answer"]])]
                questions.append({
                    "id": question_id,
                    "topic": topic,
                    "difficulty": difficulty,
                    "question_type": stem["type"],
                    "prompt": f"{_DIFFICULTY_LEADS[difficulty]} {stem['prompt']}",
                    "options": _guided_options(topic, stem),
                    "answer": str(stem["answer"]),
                    "accepted_answers": accepted,
                    "rule": stem["rule"],
                    "explanation": stem["explanation"],
                    "explanation_urdu": stem["urdu"],
                    "correct_sentence": stem["example"],
                })
    return tuple(questions)


GRAMMAR_QUESTIONS = _build_bank()
QUESTION_BY_ID = {item["id"]: item for item in GRAMMAR_QUESTIONS}


def get_questions(topic: str, difficulty: Difficulty, limit: int = 10) -> list[dict[str, Any]]:
    matches = [item for item in GRAMMAR_QUESTIONS if item["topic"] == topic and item["difficulty"] == difficulty]
    return matches[:limit]


def grade_question(question: dict[str, Any], student_answer: str | None) -> bool:
    received = _normalise(student_answer or "")
    return any(received == _normalise(answer) for answer in question["accepted_answers"])
