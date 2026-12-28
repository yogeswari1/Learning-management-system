import { useEffect, useState, type FormEvent } from "react";
import {
  ArrowRight,
  Award,
  BarChart3,
  BookOpen,
  Building2,
  CheckCircle2,
  ChevronDown,
  ChevronUp,
  Code2,
  Globe2,
  Layers,
  Loader2,
  ShieldCheck,
  Sparkles,
  TrendingUp,
  Users,
} from "lucide-react";
import { Link } from "react-router-dom";

import { Badge } from "@/components/ui/badge";
import { Button, buttonVariants } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select } from "@/components/ui/select";
import { Textarea } from "@/components/ui/textarea";
import { submitBusinessDemoRequest } from "@/lib/business-api";
import { cn } from "@/lib/utils";

const BUSINESS_COURSES = [
  {
    title: "Enterprise Python & Microservices",
    category: "Technology & Engineering",
    duration: "18h 30m",
    level: "Intermediate",
    description:
      "Production Django REST APIs, distributed systems, and automated testing for engineering teams.",
  },
  {
    title: "Full-Stack TypeScript & React",
    category: "Web & Product Engineering",
    duration: "16h 15m",
    level: "Intermediate",
    description:
      "Scalable design systems, state management, and enterprise frontend architecture.",
  },
  {
    title: "Cloud Architecture & DevOps Foundations",
    category: "Cloud & Infrastructure",
    duration: "14h 00m",
    level: "Advanced",
    description:
      "Zero-downtime deployments, IAM governance, containers, and observability pipelines.",
  },
  {
    title: "Executive Communication & Leadership",
    category: "Professional Skills",
    duration: "8h 45m",
    level: "All Levels",
    description:
      "Cross-functional alignment, stakeholder storytelling, and high-trust team management.",
  },
];

const TECH_SKILLS = [
  "Python & Backend Systems",
  "Cloud Architecture (AWS / Azure)",
  "TypeScript & React",
  "Data Science & AI Engineering",
  "Cybersecurity & Compliance",
  "Kubernetes & CI/CD",
];

const PRO_SKILLS = [
  "Engineering Leadership",
  "Agile & Product Strategy",
  "Executive Communication",
  "Project & Stakeholder Management",
  "Data-Driven Decision Making",
  "Change Management",
];

const TESTIMONIALS = [
  {
    quote:
      "HRX Business unified our onboarding and role-based learning paths across four engineering departments. Course completion rose from 38% to 84% in one quarter.",
    author: "Priya Nair",
    role: "VP of Engineering, FinScale Systems",
  },
  {
    quote:
      "Assigning curated learning tracks with clear deadlines and tracking team-level progress gave our L&D leaders real visibility without spreadsheet overhead.",
    author: "Marcus Vance",
    role: "Head of Talent & L&D, CloudCore",
  },
  {
    quote:
      "Having hands-on coding exercises directly inside the course player transformed how our junior developers practice Python and JavaScript.",
    author: "Elena Rostova",
    role: "Principal Architect, DataPulse",
  },
];

const FAQS = [
  {
    q: "How does HRX Business organize teams and departments?",
    a: "Organization Admins can structure departments and teams, invite employees via secure email invitations, assign courses or sequenced learning paths to individuals or entire teams, and track completion in real time.",
  },
  {
    q: "Can employees access existing courses, quizzes, and coding exercises?",
    a: "Yes. Assigned courses automatically link to the existing HRX LMS Course Player, including video lessons, assessments, assignments, and interactive Monaco-powered coding exercises.",
  },
  {
    q: "How is organization data isolated?",
    a: "Every workspace enforces strict organization-level permissions and database query scoping so one organization's members, learning paths, and analytics are never visible to another organization.",
  },
  {
    q: "Can we export learning analytics for leadership reviews?",
    a: "Yes. The Business Analytics section includes date-range filters, department and team breakdowns, adoption metrics, and one-click CSV report exports.",
  },
];

export function BusinessLandingPage() {
  useEffect(() => {
    window.scrollTo(0, 0);
  }, []);

  const [openFaq, setOpenFaq] = useState<number | null>(0);
  const [fullName, setFullName] = useState("");
  const [workEmail, setWorkEmail] = useState("");
  const [companyName, setCompanyName] = useState("");
  const [companySize, setCompanySize] = useState("50-200");
  const [industry, setIndustry] = useState("Technology & Software");
  const [numberOfEmployees, setNumberOfEmployees] = useState("100");
  const [phone, setPhone] = useState("");
  const [learningRequirements, setLearningRequirements] = useState("");
  const [message, setMessage] = useState("");
  const [password, setPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [submitSuccess, setSubmitSuccess] = useState<string | null>(null);
  const [submitError, setSubmitError] = useState<string | null>(null);

  const handleDemoSubmit = async (e: FormEvent) => {
    e.preventDefault();
    if (!fullName.trim() || !workEmail.trim() || !companyName.trim()) {
      setSubmitError("Contact Person, Work Email, and Company Name are required.");
      return;
    }
    if (password.length < 8) {
      setSubmitError("Admin Password must be at least 8 characters.");
      return;
    }
    if (password !== confirmPassword) {
      setSubmitError("Admin Password and Confirm Password do not match.");
      return;
    }

    setIsSubmitting(true);
    setSubmitError(null);
    setSubmitSuccess(null);
    try {
      const parsedCount = Number.parseInt(numberOfEmployees, 10);
      await submitBusinessDemoRequest({
        full_name: fullName.trim(),
        work_email: workEmail.trim(),
        company_name: companyName.trim(),
        company_size: companySize,
        industry: industry.trim(),
        number_of_employees: Number.isFinite(parsedCount) ? parsedCount : null,
        learning_requirements: learningRequirements.trim(),
        phone: phone.trim(),
        message: message.trim(),
        password,
        confirm_password: confirmPassword,
      });
      setSubmitSuccess(
        "Thank you! Your organisation onboarding & demo request has been submitted with Pending status. Once a Super Admin approves your request, you can sign in at /business/sign-in with your Work Email and password."
      );
      setFullName("");
      setWorkEmail("");
      setCompanyName("");
      setPhone("");
      setLearningRequirements("");
      setMessage("");
      setPassword("");
      setConfirmPassword("");
    } catch (err) {
      setSubmitError(
        err instanceof Error ? err.message : "Failed to submit demo request."
      );
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <div className="bg-[#F8FAFC] text-[#171717]">
      {/* Hero Section */}
      <section className="relative overflow-hidden border-b border-[#E2E8F0] bg-[#171717] text-white">
        <div className="mx-auto grid max-w-[1440px] items-center gap-10 px-4 py-16 sm:px-6 lg:grid-cols-12 lg:px-8 lg:py-24">
          <div className="space-y-6 lg:col-span-7">
            <Badge variant="brand" className="bg-[#6D28D9] text-white border-none">
              HRX Business · Enterprise Learning Platform
            </Badge>
            <h1 className="text-3xl font-extrabold tracking-tight text-white sm:text-5xl lg:leading-[1.12]">
              Upskill your workforce at the speed of business.
            </h1>
            <p className="max-w-2xl text-base leading-relaxed text-slate-300 sm:text-lg">
              Empower every department and team with curated technical and leadership courses, structured learning paths, hands-on coding labs, and real-time analytics—all in one isolated enterprise workspace.
            </p>
            <div className="flex flex-wrap items-center gap-3 pt-2">
              <a
                href="#request-demo"
                className={cn(buttonVariants({ size: "lg" }), "bg-[#6D28D9] hover:bg-[#5B21B6]")}
              >
                <span>Request a Demo</span>
                <ArrowRight className="size-4" />
              </a>
              <Link
                to="/business/courses"
                className={cn(
                  buttonVariants({ variant: "outline", size: "lg" }),
                  "border-slate-600 bg-transparent text-white hover:bg-white/10"
                )}
              >
                <BookOpen className="size-4" />
                <span>Explore Courses</span>
              </Link>
              <Link
                to="/business/dashboard"
                className={cn(
                  buttonVariants({ variant: "ghost", size: "lg" }),
                  "text-slate-200 hover:bg-white/10 hover:text-white"
                )}
              >
                <Building2 className="size-4" />
                <span>Workspace</span>
              </Link>
            </div>
            <div className="grid grid-cols-3 gap-4 border-t border-slate-800 pt-6 sm:max-w-lg">
              <div>
                <p className="text-2xl font-bold text-white">3x</p>
                <p className="text-xs text-slate-400">Faster team onboarding</p>
              </div>
              <div>
                <p className="text-2xl font-bold text-white">100%</p>
                <p className="text-xs text-slate-400">Org-isolated workspaces</p>
              </div>
              <div>
                <p className="text-2xl font-bold text-white">Real-time</p>
                <p className="text-xs text-slate-400">Completion & CSV analytics</p>
              </div>
            </div>
          </div>

          {/* Right Highlight Card */}
          <div className="lg:col-span-5">
            <Card className="border-slate-800 bg-slate-900/90 text-white shadow-2xl">
              <CardHeader>
                <CardTitle className="flex items-center gap-2 text-lg text-white">
                  <Sparkles className="size-5 text-[#A78BFA]" />
                  <span>Built for Modern L&D Teams</span>
                </CardTitle>
                <CardDescription className="text-slate-300">
                  Everything required to launch organization-wide upskilling.
                </CardDescription>
              </CardHeader>
              <CardContent className="space-y-3 text-sm text-slate-200">
                {[
                  "Role-based access for Org Admins, Managers & Employees",
                  "Department & team hierarchies with secure invite onboarding",
                  "Course & Learning Path assignments with deadlines",
                  "Interactive coding exercises, quizzes & certificates",
                  "Executive analytics dashboard with CSV reporting",
                ].map((item) => (
                  <div key={item} className="flex items-start gap-2.5">
                    <CheckCircle2 className="mt-0.5 size-4 shrink-0 text-[#A78BFA]" />
                    <span>{item}</span>
                  </div>
                ))}
              </CardContent>
            </Card>
          </div>
        </div>
      </section>

      {/* Learning & Development Features */}
      <section className="mx-auto max-w-[1440px] px-4 py-16 sm:px-6 lg:px-8">
        <div className="max-w-2xl space-y-2">
          <p className="text-xs font-bold tracking-wider text-[#6D28D9] uppercase">
            Enterprise Capabilities
          </p>
          <h2 className="text-2xl font-bold text-[#171717] sm:text-3xl">
            Everything your organization needs to develop talent
          </h2>
          <p className="text-sm text-[#64748B]">
            Designed for high-velocity teams that want measurable skill growth without fragmented tools.
          </p>
        </div>

        <div className="mt-8 grid gap-5 sm:grid-cols-2 lg:grid-cols-4">
          {[
            {
              icon: Layers,
              title: "Curated Learning Paths",
              desc: "Sequence courses into role-specific tracks like Python Developer, Full-Stack, or Cloud Architect.",
            },
            {
              icon: Users,
              title: "Team & Department Management",
              desc: "Organize employees into departments and teams, manage seats, and track group progress.",
            },
            {
              icon: BarChart3,
              title: "Actionable Analytics",
              desc: "Monitor adoption, active learners, learning hours, and export CSV reports in one click.",
            },
            {
              icon: Code2,
              title: "Hands-On Coding Labs",
              desc: "Practice Python, JavaScript, and Java directly in the browser with automated test grading.",
            },
          ].map((feat) => (
            <Card key={feat.title} className="border-[#E2E8F0] bg-white">
              <CardHeader>
                <div className="mb-2 flex size-10 items-center justify-center rounded-lg bg-[#F5F3FF] text-[#6D28D9]">
                  <feat.icon className="size-5" />
                </div>
                <CardTitle className="text-base">{feat.title}</CardTitle>
              </CardHeader>
              <CardContent className="text-xs leading-relaxed text-[#64748B]">
                {feat.desc}
              </CardContent>
            </Card>
          ))}
        </div>
      </section>

      {/* Explore Business Courses */}
      <section className="border-y border-[#E2E8F0] bg-white py-16">
        <div className="mx-auto max-w-[1440px] px-4 sm:px-6 lg:px-8">
          <div className="flex flex-wrap items-end justify-between gap-4">
            <div className="space-y-1">
              <p className="text-xs font-bold tracking-wider text-[#6D28D9] uppercase">
                Business Course Catalog
              </p>
              <h2 className="text-2xl font-bold text-[#171717] sm:text-3xl">
                Explore Business Courses
              </h2>
            </div>
            <Link
              to="/business/courses"
              className={cn(buttonVariants({ variant: "outline", size: "sm" }))}
            >
              <BookOpen className="size-4" />
              <span>Browse Full Catalog</span>
            </Link>
          </div>

          <div className="mt-8 grid gap-5 sm:grid-cols-2 lg:grid-cols-4">
            {BUSINESS_COURSES.map((course) => (
              <Card key={course.title} className="flex flex-col justify-between border-[#E2E8F0] bg-[#F8FAFC]">
                <CardHeader>
                  <div className="flex items-center justify-between gap-2">
                    <Badge variant="brand">{course.level}</Badge>
                    <span className="text-xs text-[#64748B]">{course.duration}</span>
                  </div>
                  <CardTitle className="mt-2 text-base">{course.title}</CardTitle>
                  <CardDescription className="text-xs font-medium text-[#6D28D9]">
                    {course.category}
                  </CardDescription>
                </CardHeader>
                <CardContent className="text-xs leading-relaxed text-[#64748B]">
                  {course.description}
                </CardContent>
              </Card>
            ))}
          </div>
        </div>
      </section>

      {/* Team Upskilling + Technology & Professional Skills */}
      <section className="mx-auto max-w-[1440px] px-4 py-16 sm:px-6 lg:px-8">
        <div className="grid gap-8 lg:grid-cols-2">
          <Card className="border-[#E2E8F0] bg-white">
            <CardHeader>
              <Badge variant="brand" className="w-fit">
                Technology Skills
              </Badge>
              <CardTitle className="text-xl">
                Keep engineering & IT teams ahead of change
              </CardTitle>
              <CardDescription>
                Equip developers, cloud architects, and data teams with hands-on technical mastery.
              </CardDescription>
            </CardHeader>
            <CardContent className="grid gap-2.5 sm:grid-cols-2">
              {TECH_SKILLS.map((skill) => (
                <div
                  key={skill}
                  className="flex items-center gap-2 rounded-lg border border-[#E2E8F0] bg-[#F8FAFC] px-3 py-2 text-xs font-medium text-[#171717]"
                >
                  <CheckCircle2 className="size-3.5 shrink-0 text-[#6D28D9]" />
                  <span>{skill}</span>
                </div>
              ))}
            </CardContent>
          </Card>

          <Card className="border-[#E2E8F0] bg-white">
            <CardHeader>
              <Badge variant="secondary" className="w-fit">
                Professional & Leadership Skills
              </Badge>
              <CardTitle className="text-xl">
                Develop resilient managers and cross-functional leaders
              </CardTitle>
              <CardDescription>
                Build communication, strategic execution, and leadership capability across every department.
              </CardDescription>
            </CardHeader>
            <CardContent className="grid gap-2.5 sm:grid-cols-2">
              {PRO_SKILLS.map((skill) => (
                <div
                  key={skill}
                  className="flex items-center gap-2 rounded-lg border border-[#E2E8F0] bg-[#F8FAFC] px-3 py-2 text-xs font-medium text-[#171717]"
                >
                  <CheckCircle2 className="size-3.5 shrink-0 text-[#16A34A]" />
                  <span>{skill}</span>
                </div>
              ))}
            </CardContent>
          </Card>
        </div>
      </section>

      {/* Learning Analytics Highlights & Organization-Wide Benefits */}
      <section className="border-y border-[#E2E8F0] bg-white py-16">
        <div className="mx-auto grid max-w-[1440px] items-center gap-10 px-4 sm:px-6 lg:grid-cols-12 lg:px-8">
          <div className="space-y-4 lg:col-span-6">
            <p className="text-xs font-bold tracking-wider text-[#6D28D9] uppercase">
              Learning Analytics & ROI
            </p>
            <h2 className="text-2xl font-bold text-[#171717] sm:text-3xl">
              Measure skill adoption across every department and team
            </h2>
            <p className="text-sm leading-relaxed text-[#64748B]">
              Track active learners, course completion rates, pending mandatory assignments, and learning path velocity with date-range filtering and downloadable CSV reports.
            </p>
            <div className="grid gap-3 sm:grid-cols-2 pt-2">
              {[
                { icon: TrendingUp, label: "Department & Team Benchmarks" },
                { icon: Award, label: "Completion & Certificate Tracking" },
                { icon: ShieldCheck, label: "Strict Tenant Data Isolation" },
                { icon: Globe2, label: "Unified Employee Learning Portal" },
              ].map((item) => (
                <div key={item.label} className="flex items-center gap-2 text-xs font-semibold text-[#171717]">
                  <item.icon className="size-4 text-[#6D28D9]" />
                  <span>{item.label}</span>
                </div>
              ))}
            </div>
          </div>

          <div className="grid gap-4 sm:grid-cols-2 lg:col-span-6">
            {[
              { label: "User Adoption Rate", value: "86%", note: "Active learners across teams" },
              { label: "Course Completion", value: "79%", note: "Assigned courses completed on time" },
              { label: "Avg. Learning Hours", value: "14.5h", note: "Per employee per quarter" },
              { label: "Path Velocity", value: "2.4x", note: "Faster skill readiness" },
            ].map((stat) => (
              <Card key={stat.label} className="border-[#E2E8F0] bg-[#F8FAFC]">
                <CardContent className="p-5">
                  <p className="text-xs font-semibold text-[#64748B]">{stat.label}</p>
                  <p className="mt-1 text-3xl font-extrabold text-[#6D28D9]">{stat.value}</p>
                  <p className="mt-1 text-xs text-[#64748B]">{stat.note}</p>
                </CardContent>
              </Card>
            ))}
          </div>
        </div>
      </section>

      {/* Testimonials */}
      <section className="mx-auto max-w-[1440px] px-4 py-16 sm:px-6 lg:px-8">
        <div className="text-center space-y-2">
          <p className="text-xs font-bold tracking-wider text-[#6D28D9] uppercase">
            Customer Stories
          </p>
          <h2 className="text-2xl font-bold text-[#171717] sm:text-3xl">
            Trusted by forward-thinking L&D teams
          </h2>
        </div>

        <div className="mt-8 grid gap-5 lg:grid-cols-3">
          {TESTIMONIALS.map((item) => (
            <Card key={item.author} className="border-[#E2E8F0] bg-white">
              <CardContent className="flex h-full flex-col justify-between gap-4 p-6">
                <p className="text-sm leading-relaxed text-[#334155]">
                  &ldquo;{item.quote}&rdquo;
                </p>
                <div className="border-t border-[#E2E8F0] pt-3">
                  <p className="text-sm font-bold text-[#171717]">{item.author}</p>
                  <p className="text-xs text-[#64748B]">{item.role}</p>
                </div>
              </CardContent>
            </Card>
          ))}
        </div>
      </section>

      {/* Request a Demo CTA Form */}
      <section
        id="request-demo"
        className="border-y border-[#E2E8F0] bg-[#171717] py-16 text-white"
      >
        <div className="mx-auto grid max-w-[1440px] gap-10 px-4 sm:px-6 lg:grid-cols-12 lg:px-8">
          <div className="space-y-4 lg:col-span-5">
            <Badge variant="brand" className="bg-[#6D28D9] text-white border-none">
              Get Started
            </Badge>
            <h2 className="text-2xl font-bold text-white sm:text-3xl">
              Request a personalized HRX Business demo
            </h2>
            <p className="text-sm leading-relaxed text-slate-300">
              Tell us about your organization size and upskilling goals. We will provision an isolated Business workspace and walk your team through learning paths, assignments, and analytics.
            </p>
          </div>

          <Card className="border-slate-800 bg-white text-[#171717] lg:col-span-7">
            <CardHeader>
              <CardTitle className="text-lg">Request a Demo</CardTitle>
              <CardDescription>
                Fill out your details below and our enterprise team will reach out.
              </CardDescription>
            </CardHeader>
            <form onSubmit={(e) => void handleDemoSubmit(e)}>
              <CardContent className="space-y-4">
                {submitSuccess && (
                  <div
                    role="status"
                    className="rounded-lg border border-green-200 bg-green-50 p-3 text-xs font-medium text-[#16A34A]"
                  >
                    {submitSuccess}
                  </div>
                )}
                {submitError && (
                  <div
                    role="alert"
                    className="rounded-lg border border-red-200 bg-red-50 p-3 text-xs font-medium text-red-700"
                  >
                    {submitError}
                  </div>
                )}

                <div className="grid gap-4 sm:grid-cols-2">
                  <div className="space-y-1.5">
                    <Label htmlFor="demo-name">Full Name</Label>
                    <Input
                      id="demo-name"
                      value={fullName}
                      onChange={(e) => setFullName(e.target.value)}
                      placeholder="Alex Rivera"
                      required
                    />
                  </div>
                  <div className="space-y-1.5">
                    <Label htmlFor="demo-email">Work Email</Label>
                    <Input
                      id="demo-email"
                      type="email"
                      value={workEmail}
                      onChange={(e) => setWorkEmail(e.target.value)}
                      placeholder="alex@company.com"
                      required
                    />
                  </div>
                </div>

                <div className="grid gap-4 sm:grid-cols-3">
                  <div className="space-y-1.5">
                    <Label htmlFor="demo-company">Company Name</Label>
                    <Input
                      id="demo-company"
                      value={companyName}
                      onChange={(e) => setCompanyName(e.target.value)}
                      placeholder="Acme Corp"
                      required
                    />
                  </div>
                  <div className="space-y-1.5">
                    <Label htmlFor="demo-size">Company Size</Label>
                    <Select
                      id="demo-size"
                      value={companySize}
                      onChange={(e) => setCompanySize(e.target.value)}
                    >
                      <option value="1-50">1 - 50</option>
                      <option value="50-200">50 - 200</option>
                      <option value="200-1000">200 - 1,000</option>
                      <option value="1000+">1,000+</option>
                    </Select>
                  </div>
                  <div className="space-y-1.5">
                    <Label htmlFor="demo-phone">Phone (Optional)</Label>
                    <Input
                      id="demo-phone"
                      value={phone}
                      onChange={(e) => setPhone(e.target.value)}
                      placeholder="+1 555 0199"
                    />
                  </div>
                </div>

                <div className="grid gap-4 sm:grid-cols-2">
                  <div className="space-y-1.5">
                    <Label htmlFor="demo-industry">Industry</Label>
                    <Input
                      id="demo-industry"
                      value={industry}
                      onChange={(e) => setIndustry(e.target.value)}
                      placeholder="Technology, Finance..."
                    />
                  </div>
                  <div className="space-y-1.5">
                    <Label htmlFor="demo-emp-count">Number of Employees</Label>
                    <Input
                      id="demo-emp-count"
                      type="number"
                      min={1}
                      value={numberOfEmployees}
                      onChange={(e) => setNumberOfEmployees(e.target.value)}
                    />
                  </div>
                </div>

                <div className="grid gap-4 sm:grid-cols-2">
                  <div className="space-y-1.5">
                    <Label htmlFor="demo-password">Create Admin Password</Label>
                    <Input
                      id="demo-password"
                      type="password"
                      autoComplete="new-password"
                      value={password}
                      onChange={(e) => setPassword(e.target.value)}
                      placeholder="Minimum 8 characters"
                      required
                    />
                  </div>
                  <div className="space-y-1.5">
                    <Label htmlFor="demo-confirm-password">Confirm Password</Label>
                    <Input
                      id="demo-confirm-password"
                      type="password"
                      autoComplete="new-password"
                      value={confirmPassword}
                      onChange={(e) => setConfirmPassword(e.target.value)}
                      placeholder="Re-enter password"
                      required
                    />
                  </div>
                </div>

                <div className="space-y-1.5">
                  <Label htmlFor="demo-msg">Learning Goals</Label>
                  <Textarea
                    id="demo-msg"
                    rows={3}
                    value={message}
                    onChange={(e) => setMessage(e.target.value)}
                    placeholder="Tell us which skills, teams, or learning paths you want to launch..."
                  />
                </div>

                <Button type="submit" size="sm" disabled={isSubmitting}>
                  {isSubmitting && <Loader2 className="animate-spin" />}
                  <span>Submit Demo Request</span>
                </Button>
              </CardContent>
            </form>
          </Card>
        </div>
      </section>

      {/* FAQ Section */}
      <section id="faq" className="mx-auto max-w-4xl px-4 py-16 sm:px-6 lg:px-8">
        <div className="text-center space-y-2 mb-8">
          <p className="text-xs font-bold tracking-wider text-[#6D28D9] uppercase">
            FAQ
          </p>
          <h2 className="text-2xl font-bold text-[#171717] sm:text-3xl">
            Frequently Asked Questions
          </h2>
        </div>

        <div className="space-y-3">
          {FAQS.map((faq, idx) => {
            const isOpen = openFaq === idx;
            return (
              <Card key={faq.q} className="border-[#E2E8F0] bg-white">
                <button
                  type="button"
                  onClick={() => setOpenFaq(isOpen ? null : idx)}
                  className="flex w-full items-center justify-between gap-4 p-4 text-left"
                >
                  <span className="text-sm font-bold text-[#171717]">{faq.q}</span>
                  {isOpen ? (
                    <ChevronUp className="size-4 shrink-0 text-[#6D28D9]" />
                  ) : (
                    <ChevronDown className="size-4 shrink-0 text-[#64748B]" />
                  )}
                </button>
                {isOpen && (
                  <CardContent className="border-t border-[#E2E8F0] pt-3 text-xs leading-relaxed text-[#64748B]">
                    {faq.a}
                  </CardContent>
                )}
              </Card>
            );
          })}
        </div>
      </section>
    </div>
  );
}
