"""Idempotent demo message threads seeding for Instructor Portal -> Communication -> Messages."""

from datetime import timedelta
from django.utils import timezone
from apps.instructors.models import InstructorProfile
from apps.lms.models import InstructorMessageThread

DEMO_THREADS = [
    ("Aarav Sharma", "aarav.sharma@example.com", "[Demo] Python Programming Foundations", True, True,
     "Hi! In Module 3, should we use list comprehensions or generator expressions for large CSV files?",
     "Great question, Aarav! Use generator expressions when streaming large CSVs so memory stays constant."),
    ("Priya Nair", "priya.nair@example.com", "[Demo] Full Stack Web Development Bootcamp", True, True,
     "Could you clarify the deadline and rubric for the REST API authentication assignment?",
     "Sure Priya—the rubric weighs JWT validation (40%), error handling (30%), and unit tests (30%)."),
    ("Rohan Verma", "rohan.verma@example.com", "[Demo] React 19 & TypeScript Patterns", True, False,
     "Lecture 7 on custom hooks was super clear! Do you recommend React Query for server state here?",
     "Thanks Rohan! Yes, React Query pairs really well with the custom hook patterns from Lecture 7."),
    ("Sneha Iyer", "sneha.iyer@example.com", "[Demo] Data Science & Pandas Analytics", True, True,
     "I enrolled yesterday—where can I download the Jupyter notebook datasets for Section 2?",
     None),
    ("Vikram Patel", "vikram.patel@example.com", "[Demo] Cloud Computing with AWS", True, False,
     "The video player buffers at 1080p on my connection during the VPC lab walkthrough.",
     None),
    ("Ananya Gupta", "ananya.gupta@example.com", "[Demo] Python for Data Science & AI", True, True,
     "Once I finish the final capstone quiz, how long does it take for my certificate to generate?",
     None),
    ("Karthik Reddy", "karthik.reddy@example.com", "[Demo] Java Spring Boot Microservices", False, False,
     "Just wanted to share that I completed 80% of the course and landed an internship interview!",
     "Congratulations Karthik! Let me know if you want feedback on your Spring Boot portfolio project."),
    ("Meera Krishnan", "meera.krishnan@example.com", "[Demo] UI/UX Design Systems in Figma", False, True,
     "Is there a Figma community template link for the design tokens exercise in Module 4?",
     "Yes Meera, I just added the updated Figma link in the Lecture 4 downloadable resources."),
    ("Siddharth Joshi", "siddharth.joshi@example.com", "[Demo] Machine Learning & Scikit-Learn", True, False,
     "Why did my cross-validation score drop when I added polynomial features without scaling?",
     None),
    ("Neha Kulkarni", "neha.kulkarni@example.com", "[Demo] SQL & PostgreSQL Performance", False, False,
     "Thank you for the EXPLAIN ANALYZE breakdown—it helped me optimize a slow production query.",
     "Glad to hear that, Neha! Indexing the composite filter column makes a huge difference."),
    ("Arjun Malhotra", "arjun.malhotra@example.com", "[Demo] Cybersecurity & Network Defense", False, True,
     "Can I switch from the monthly plan to lifetime course access without losing my progress?",
     "Yes Arjun, your progress is tied to your learner account and carries over automatically."),
    ("Divya Menon", "divya.menon@example.com", "[Demo] Digital Marketing & SEO Strategy", True, False,
     "In Assignment 2, should we submit a Google Sheet audit or a PDF executive summary?",
     None),
    ("Rahul Deshmukh", "rahul.deshmukh@example.com", "[Demo] Docker & Kubernetes Essentials", False, False,
     "My local Docker Compose build failed on port 5432 because PostgreSQL was already running.",
     "Good catch Rahul—either stop the local Postgres service or map the container to port 5433."),
    ("Ishita Chatterjee", "ishita.chatterjee@example.com", "[Demo] Artificial Intelligence & Prompting", False, True,
     "Will you be adding a bonus lecture on structured JSON outputs and tool calling?",
     "Yes! A new 15-minute walkthrough on structured outputs is scheduled for next week."),
    ("Aditya Rao", "aditya.rao@example.com", "[Demo] Core Java & Object-Oriented Design", False, False,
     "Could you review my repository for the banking system OOP project when you have a moment?",
     "Sure Aditya, share the GitHub link here and I will leave inline review comments."),
    ("Kavya Bansal", "kavya.bansal@example.com", "[Demo] Yoga and Mindfulness for Creators", False, True,
     "The 15-minute desk stretch routine has been a lifesaver between coding sessions!",
     "So happy to hear that, Kavya! Consistency for 10–15 minutes daily is key."),
    ("Nikhil Saxena", "nikhil.saxena@example.com", "[Demo] Music Production & Mixing Basics", True, False,
     "Which free EQ plugin do you recommend for beginners practicing vocal compression?",
     None),
    ("Pooja Agarwal", "pooja.agarwal@example.com", "[Demo] Business Communication Mastery", False, False,
     "My certificate name has a middle initial missing—how can I update it before downloading?",
     "You can update your full name in Profile Settings and re-download the certificate PDF."),
]


def seed_demo_message_threads(profile: InstructorProfile) -> int:
    """Create 18 realistic demo message threads idempotently."""
    created_count = 0
    now = timezone.now()
    for idx, (name, email, course, unread, online, learner_msg, reply_msg) in enumerate(DEMO_THREADS):
        msgs = [
            {
                "id": f"demo-msg-{idx}-1",
                "sender": "learner",
                "author": name,
                "body": learner_msg,
                "sent_at": (now - timedelta(hours=idx * 3 + 2)).isoformat(),
            }
        ]
        if reply_msg:
            msgs.append(
                {
                    "id": f"demo-msg-{idx}-2",
                    "sender": "instructor",
                    "author": profile.user.full_name or "HRX Instructor",
                    "body": reply_msg,
                    "sent_at": (now - timedelta(hours=idx * 3 + 1)).isoformat(),
                }
            )
        _, created = InstructorMessageThread.objects.get_or_create(
            instructor=profile,
            learner_email=email,
            course_title=course,
            defaults={
                "learner_name": name,
                "unread": unread,
                "online": online,
                "is_demo": True,
                "messages": msgs,
            },
        )
        if created:
            created_count += 1
    return created_count
