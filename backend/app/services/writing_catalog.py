"""Curated, original Writing practice prompts and visual task data.

The catalog is deliberately data-first. It gives the examiner and frontend a
stable task identifier without coupling a student's draft to a generated model
response or to copyrighted test material.
"""

from __future__ import annotations

from typing import Any


def _task1(task_id: str, title: str, prompt: str, visual_type: str, visual_data: dict[str, Any], checklist: list[str]) -> dict[str, Any]:
    return {
        "id": task_id, "task_type": "task1", "writing_type": "academic", "title": title,
        "prompt": prompt, "instructions": ["Summarise the information by selecting and reporting the main features.", "Make comparisons where relevant."],
        "checklist": checklist, "visual_type": visual_type, "visual_data": visual_data,
        "letter_tone": None, "category": "data description", "source": "IELTS-Coach original practice data", "license": "Original application content",
    }


def _letter(task_id: str, title: str, prompt: str, tone: str, checklist: list[str]) -> dict[str, Any]:
    return {
        "id": task_id, "task_type": "task1", "writing_type": "general", "title": title,
        "prompt": prompt, "instructions": ["Write a letter responding to the situation.", "Use an appropriate tone and organise the letter clearly."],
        "checklist": checklist, "visual_type": None, "visual_data": None, "letter_tone": tone, "category": "letter",
        "source": "IELTS-Coach original practice prompt", "license": "Original application content",
    }


def _task2(task_id: str, title: str, prompt: str, category: str) -> dict[str, Any]:
    return {
        "id": task_id, "task_type": "task2", "writing_type": "academic", "title": title,
        "prompt": prompt, "instructions": ["Give reasons for your answer.", "Include relevant examples from your knowledge or experience."],
        "checklist": ["Answer every part", "Develop a clear position", "Use organised paragraphs", "Use specific examples"],
        "visual_type": None, "visual_data": None, "letter_tone": None, "category": category,
        "source": "IELTS-Coach original practice prompt", "license": "Original application content",
    }


ACADEMIC_TASK1 = [
    _task1("academic-chart-01", "Urban transport use", "The chart shows the percentages of residents using four forms of transport in a city in 2000 and 2020.", "bar", {"labels": ["Bus", "Car", "Bicycle", "Rail"], "series": [{"label": "2000", "values": [42, 38, 8, 12]}, {"label": "2020", "values": [31, 29, 18, 22]}]}, ["Clear overview", "Select key changes", "Compare years", "At least 150 words"]),
    _task1("academic-chart-02", "Household energy", "The line graph shows the average monthly household energy use in three regions from January to June.", "line", {"labels": ["Jan", "Feb", "Mar", "Apr", "May", "Jun"], "series": [{"label": "North", "values": [310, 295, 270, 240, 225, 210]}, {"label": "Central", "values": [260, 255, 250, 245, 240, 238]}, {"label": "South", "values": [190, 205, 230, 250, 275, 300]}]}, ["Describe overall trends", "Use accurate comparisons", "Mention notable turning points", "At least 150 words"]),
    _task1("academic-chart-03", "City budget allocation", "The pie charts compare how a city allocated its annual budget in 2010 and 2025.", "pie", {"labels": ["Housing", "Transport", "Health", "Education", "Parks"], "series": [{"label": "2010", "values": [18, 25, 20, 27, 10]}, {"label": "2025", "values": [24, 20, 24, 22, 10]}]}, ["Summarise the largest shares", "Compare both years", "Avoid listing every figure", "At least 150 words"]),
    _task1("academic-chart-04", "Library visitors", "The table shows the number of visitors to five library sections on weekdays and weekends.", "table", {"columns": ["Section", "Weekdays", "Weekends"], "rows": [["Fiction", 420, 610], ["Science", 180, 240], ["Children", 350, 720], ["History", 210, 260], ["Digital", 290, 400]]}, ["Identify highest and lowest", "Compare both periods", "Group related figures", "At least 150 words"]),
    _task1("academic-chart-05", "Water treatment process", "The diagram illustrates the stages used to treat river water before it is supplied to homes.", "process", {"steps": ["Screening", "Sedimentation", "Filtration", "Carbon treatment", "Disinfection", "Storage"]}, ["Describe all major stages", "Use sequence language", "Keep the description factual", "At least 150 words"]),
    _task1("academic-chart-06", "Campus redevelopment", "The maps show how a college campus changed between 2005 and 2025.", "map", {"before": ["car park north", "library west", "open field east", "cafeteria south"], "after": ["science building north", "library west", "student centre east", "cafeteria south", "cycle path around campus"]}, ["Give an overall comparison", "Use location language", "Highlight additions and removals", "At least 150 words"]),
    _task1("academic-chart-07", "Employment by sector", "The bar chart compares the percentage of workers employed in five sectors in two countries.", "bar", {"labels": ["Agriculture", "Manufacturing", "Retail", "Education", "Technology"], "series": [{"label": "Country A", "values": [18, 24, 20, 16, 22]}, {"label": "Country B", "values": [8, 20, 28, 19, 25]}]}, ["Compare countries", "Highlight contrasts", "Use approximate language", "At least 150 words"]),
    _task1("academic-chart-08", "Rainfall and reservoir levels", "The graph compares monthly rainfall with the level of a reservoir over one year.", "line", {"labels": ["Jan", "Mar", "May", "Jul", "Sep", "Nov"], "series": [{"label": "Rainfall (mm)", "values": [80, 65, 42, 18, 35, 72]}, {"label": "Reservoir (%)", "values": [72, 68, 58, 45, 42, 55]}]}, ["Explain the broad relationship", "Report peaks and lows", "Do not claim causation without evidence", "At least 150 words"]),
    _task1("academic-chart-09", "Meal preferences", "The table gives the percentage of students choosing five lunch options in 2015, 2020 and 2025.", "table", {"columns": ["Option", "2015", "2020", "2025"], "rows": [["Home meal", 44, 39, 31], ["Canteen", 28, 32, 35], ["Takeaway", 16, 18, 21], ["Fruit snack", 8, 7, 8], ["Other", 4, 4, 5]]}, ["Describe the main shift", "Compare three years", "Group stable categories", "At least 150 words"]),
    _task1("academic-chart-10", "Recycling route", "The diagram shows how household waste is collected and processed into reusable materials.", "process", {"steps": ["Household sorting", "Collection", "Material separation", "Cleaning", "Manufacturing", "Retail distribution"]}, ["Cover the complete cycle", "Use passive forms where useful", "Avoid personal opinions", "At least 150 words"]),
    _task1("academic-chart-11", "Park facilities", "The maps show the layout of a public park before and after a renovation.", "map", {"before": ["pond centre", "playground north", "footpath east", "unused land south"], "after": ["pond centre", "playground north-west", "cafe east", "sports court south", "new paths and garden"]}, ["Summarise the major changes", "Use precise positions", "Mention retained features", "At least 150 words"]),
    _task1("academic-chart-12", "Broadband access", "The chart shows the percentage of households with broadband access in four regions from 2012 to 2022.", "bar", {"labels": ["West", "East", "North", "South"], "series": [{"label": "2012", "values": [54, 48, 39, 44]}, {"label": "2022", "values": [91, 86, 78, 83]}]}, ["Compare regional growth", "Identify the leading region", "Use data selectively", "At least 150 words"]),
    _task1("academic-chart-13", "Museum attendance", "The line graph shows monthly attendance at two museums during one calendar year.", "line", {"labels": ["Jan", "Mar", "May", "Jul", "Sep", "Nov"], "series": [{"label": "Museum A", "values": [22, 25, 31, 48, 37, 28]}, {"label": "Museum B", "values": [18, 21, 24, 29, 34, 40]}]}, ["Compare changing patterns", "Report crossings", "Mention the overall direction", "At least 150 words"]),
    _task1("academic-chart-14", "Research funding", "The pie chart compares the sources of funding for a research project in 2018 and 2024.", "pie", {"labels": ["Government", "University", "Industry", "Charity"], "series": [{"label": "2018", "values": [45, 30, 15, 10]}, {"label": "2024", "values": [35, 25, 30, 10]}]}, ["Compare proportions", "Highlight the largest changes", "Use proportion language", "At least 150 words"]),
    _task1("academic-chart-15", "Greenhouse crop cycle", "The diagram illustrates the production cycle for tomatoes in a commercial greenhouse.", "process", {"steps": ["Seed selection", "Nursery growth", "Transplanting", "Climate control", "Harvesting", "Packing"]}, ["Explain the ordered stages", "Use clear sequencing", "Include the final output", "At least 150 words"]),
]

GENERAL_TASK1 = [
    _letter("general-letter-01", "Neighbourhood noise", "You recently moved into a new neighbourhood and your neighbour has been making noise late at night. Write a letter to the neighbour.", "semi-formal", ["Explain the problem politely", "Give a specific example", "Suggest a reasonable solution", "At least 150 words"]),
    _letter("general-letter-02", "Damaged delivery", "A package you ordered arrived damaged. Write a letter to the company that delivered it.", "formal", ["Describe the damage", "Include useful order details", "Request a clear remedy", "At least 150 words"]),
    _letter("general-letter-03", "Friend visiting", "A friend from another country will visit your town. Write a letter suggesting places to go and things to do.", "informal", ["Suggest a simple plan", "Explain why places suit your friend", "Ask about their preferences", "At least 150 words"]),
    _letter("general-letter-04", "Community course", "You want to join a weekend course at a local college. Write a letter asking for information.", "formal", ["Ask about dates and fees", "Explain your relevant interest", "Request enrolment details", "At least 150 words"]),
    _letter("general-letter-05", "Shared garden", "Your building has an unused garden. Write a letter to the building manager suggesting how residents could use it.", "semi-formal", ["Describe the opportunity", "Propose two uses", "Explain the benefits", "At least 150 words"]),
    _letter("general-letter-06", "Borrowed item", "A colleague lent you an item, but you accidentally damaged it. Write a letter to your colleague.", "informal", ["Apologise clearly", "Explain what happened", "Offer a practical solution", "At least 150 words"]),
    _letter("general-letter-07", "Public transport service", "Bus services in your area have become less reliable. Write a letter to the local transport authority.", "formal", ["Describe the impact", "Give relevant examples", "Suggest improvements", "At least 150 words"]),
    _letter("general-letter-08", "New workplace", "You have started a new job in another town. Write a letter to a friend describing your work and new area.", "informal", ["Describe the job", "Describe the town", "Invite your friend to visit", "At least 150 words"]),
    _letter("general-letter-09", "Hotel feedback", "You recently stayed at a hotel and were unhappy with one aspect of the service. Write a letter to the manager.", "formal", ["Explain the issue", "State how it affected your stay", "Request an appropriate response", "At least 150 words"]),
    _letter("general-letter-10", "Local event", "Your town plans to hold a cultural event. Write a letter to the organiser offering help and ideas.", "semi-formal", ["Offer specific help", "Suggest an activity", "Explain your relevant experience", "At least 150 words"]),
]

TASK2 = [
    _task2("task2-01", "Technology and relationships", "Some people believe technology has made communication easier, while others think it has reduced the quality of personal relationships. Discuss both views and give your own opinion.", "discuss both views"),
    _task2("task2-02", "Public transport investment", "Governments should invest more in public transport than in building new roads. To what extent do you agree or disagree?", "opinion"),
    _task2("task2-03", "Children and competition", "Some people think competition should be encouraged in schools, while others believe cooperation is more important. Discuss both views and give your opinion.", "discuss both views"),
    _task2("task2-04", "Remote work", "Working from home has more advantages than disadvantages for employees and employers. To what extent do you agree or disagree?", "opinion"),
    _task2("task2-05", "Healthy food prices", "The best way to improve public health is to make healthy food cheaper. What other measures might be effective?", "problem and solution"),
    _task2("task2-06", "University attendance", "More people are choosing to study online instead of attending university in person. What are the reasons for this, and is it a positive or negative development?", "two-part"),
    _task2("task2-07", "Historic buildings", "Old buildings should be protected even when this prevents new housing from being built. Discuss both views and give your opinion.", "discuss both views"),
    _task2("task2-08", "Advertising to children", "Advertising aimed at children should be banned. To what extent do you agree or disagree?", "opinion"),
    _task2("task2-09", "International travel", "International travel brings more benefits than drawbacks to the countries people visit. Discuss both views and give your opinion.", "discuss both views"),
    _task2("task2-10", "City green space", "Cities should provide more parks and open spaces rather than shopping centres. To what extent do you agree or disagree?", "opinion"),
    _task2("task2-11", "Career choice", "Some people choose a career for status, while others choose one for personal satisfaction. Discuss both approaches and give your opinion.", "discuss both views"),
    _task2("task2-12", "Recycling responsibility", "Recycling household waste should be the responsibility of individuals, not governments. Do you agree or disagree?", "opinion"),
    _task2("task2-13", "Public libraries", "Public libraries are no longer necessary because people can access information online. Discuss both views and give your opinion.", "discuss both views"),
    _task2("task2-14", "Working hours", "Many employees work longer hours than in the past. What are the reasons for this, and what problems can it cause?", "problem and solution"),
    _task2("task2-15", "School subjects", "Schools should teach practical skills such as managing money as well as traditional academic subjects. To what extent do you agree or disagree?", "opinion"),
    _task2("task2-16", "News consumption", "People now receive most news through social media. Is this a positive or negative development?", "development"),
    _task2("task2-17", "Tourism and culture", "Tourism can damage local cultures and traditions. What problems can this cause, and how can they be addressed?", "problem and solution"),
    _task2("task2-18", "Public figures", "Public figures have a responsibility to set a good example for young people. To what extent do you agree or disagree?", "opinion"),
    _task2("task2-19", "School start times", "Some people think schools should start later in the morning. Discuss the possible advantages and disadvantages.", "advantages and disadvantages"),
    _task2("task2-20", "Electric vehicles", "The widespread use of electric vehicles is the best way to reduce urban pollution. To what extent do you agree or disagree?", "opinion"),
    _task2("task2-21", "Housing affordability", "In many cities, housing is becoming unaffordable for ordinary people. What causes this problem and what solutions are possible?", "problem and solution"),
    _task2("task2-22", "Art in education", "Art classes are as important as science classes in schools. To what extent do you agree or disagree?", "opinion"),
    _task2("task2-23", "Ageing populations", "Many countries have an ageing population. What challenges does this create, and how could governments respond?", "problem and solution"),
    _task2("task2-24", "Online shopping", "The growth of online shopping is changing the way people live. Is this a positive or negative development?", "development"),
    _task2("task2-25", "Scientific research", "Scientific research should be controlled by governments rather than private companies. Discuss both views and give your opinion.", "discuss both views"),
    _task2("task2-26", "Languages at school", "Every child should learn at least one foreign language at school. To what extent do you agree or disagree?", "opinion"),
    _task2("task2-27", "Workplace technology", "Automation will create more jobs than it removes. Discuss both sides and give your opinion.", "discuss both views"),
    _task2("task2-28", "Community volunteering", "Young people should be required to do unpaid community work in their free time. To what extent do you agree or disagree?", "opinion"),
    _task2("task2-29", "Food waste", "Food is wasted in homes and restaurants. Why does this happen, and what can be done to reduce it?", "problem and solution"),
    _task2("task2-30", "Museums and admission", "Museums should be free for everyone. Discuss the advantages and disadvantages of this policy.", "advantages and disadvantages"),
]

WRITING_CATALOG = ACADEMIC_TASK1 + GENERAL_TASK1 + TASK2


def validate_writing_catalog() -> None:
    expected = {"academic": 15, "general": 10, "task2": 30}
    actual = {"academic": len(ACADEMIC_TASK1), "general": len(GENERAL_TASK1), "task2": len(TASK2)}
    if actual != expected or len({item["id"] for item in WRITING_CATALOG}) != len(WRITING_CATALOG):
        raise RuntimeError(f"Writing catalog integrity failure: {actual}")
    for item in WRITING_CATALOG:
        if not item["prompt"] or (item["task_type"] == "task1" and item["writing_type"] == "academic" and not item["visual_data"]):
            raise RuntimeError(f"Writing catalog item is incomplete: {item['id']}")


validate_writing_catalog()


def get_writing_catalog() -> dict[str, Any]:
    return {"academic_task1": ACADEMIC_TASK1, "general_task1": GENERAL_TASK1, "task2": TASK2, "counts": {"academic_task1": len(ACADEMIC_TASK1), "general_task1": len(GENERAL_TASK1), "task2": len(TASK2)}}


def get_writing_task(task_id: str) -> dict[str, Any] | None:
    return next((item for item in WRITING_CATALOG if item["id"] == task_id), None)
