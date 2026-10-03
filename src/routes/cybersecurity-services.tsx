import { createFileRoute, Link } from "@tanstack/react-router";
import { ArrowRight, CheckCircle2, Network, Server, AppWindow, Wrench, Layers } from "lucide-react";
import { PageShell } from "@/components/site/PageShell";
import { CategoryHero } from "@/components/site/CategoryHero";
import heroImg from "@/assets/services/cybersecurity.jpg";

const URL = "https://evertechcorp.com/cybersecurity-services";
const TITLE = "Cybersecurity Services in Pakistan | Evertech Corporation";
const DESC =
  "Evertech Corporation provides cybersecurity services in Pakistan including security assessments, firewall and network security, VAPT, endpoint security, vulnerability management, security hardening and managed security solutions.";

const industries = [
  "Corporate & Enterprise",
  "Banking & Financial Services",
  "Manufacturing & Logistics",
  "Healthcare",
  "Education & Institutions",
];

const included = [
  { title: "Cybersecurity Assessment", desc: "Assess your IT environment to identify security weaknesses, configuration issues and potential cybersecurity risks." },
  { title: "Firewall & Network Security", desc: "Protect your business network with firewall solutions, secure VPN, network segmentation, intrusion prevention and network security controls." },
  { title: "Vulnerability Assessment & VAPT", desc: "Identify vulnerabilities across networks, systems and infrastructure and prioritize security risks for remediation." },
  { title: "Endpoint Security", desc: "Protect laptops, desktops and servers against malware, ransomware, unauthorized access and other endpoint security threats." },
  { title: "Security Hardening", desc: "Strengthen servers, endpoints, firewalls and network devices through secure configuration, access controls and security hardening." },
  { title: "Security Monitoring & Support", desc: "Improve visibility into your IT environment with security monitoring, alert management, remediation support and ongoing cybersecurity assistance." },
];

const process = [
  { step: "01", title: "Assess", desc: "We review your network, systems, endpoints and existing security controls to understand your current security posture." },
  { step: "02", title: "Identify & Plan", desc: "We identify vulnerabilities, security gaps and risks and develop practical recommendations based on your business requirements." },
  { step: "03", title: "Secure & Implement", desc: "We deploy, configure and strengthen appropriate cybersecurity technologies and security controls." },
  { step: "04", title: "Monitor & Support", desc: "We provide ongoing technical support, security reviews and remediation assistance to help maintain your security posture." },
];

const jsonLd = [
  {
    "@context": "https://schema.org",
    "@type": "BreadcrumbList",
    itemListElement: [
      { "@type": "ListItem", position: 1, name: "Home", item: "https://evertechcorp.com/" },
      { "@type": "ListItem", position: 2, name: "Services", item: "https://evertechcorp.com/services" },
      { "@type": "ListItem", position: 3, name: "Cybersecurity Services", item: URL },
    ],
  },
  {
    "@context": "https://schema.org",
    "@type": "Service",
    name: "Cybersecurity Services",
    serviceType: "Cybersecurity services",
    description: DESC,
    url: URL,
    areaServed: { "@type": "Country", name: "Pakistan" },
    provider: {
      "@type": "Organization",
      name: "Evertech Corporation",
      url: "https://evertechcorp.com",
      email: "sales@evertechcorp.com",
      telephone: "+92 325 5024236",
      address: {
        "@type": "PostalAddress",
        streetAddress: "Office #28, 4th Floor Hafeez Centre, Gulberg III",
        addressLocality: "Lahore",
        postalCode: "54660",
        addressCountry: "PK",
      },
    },
  },
];

export const Route = createFileRoute("/cybersecurity-services")({
  head: () => ({
    meta: [
      { title: TITLE },
      { name: "description", content: DESC },
      { name: "robots", content: "index, follow" },
      { property: "og:title", content: TITLE },
      { property: "og:description", content: DESC },
      { property: "og:type", content: "website" },
      { property: "og:url", content: URL },
      { name: "twitter:card", content: "summary_large_image" },
    ],
    links: [{ rel: "canonical", href: URL }],
    scripts: jsonLd.map((j) => ({ type: "application/ld+json", children: JSON.stringify(j) })),
  }),
  component: CybersecurityPage,
});

const related = [
  { label: "Networking Solutions", to: "/services/networking", icon: Network },
  { label: "Servers", to: "/products/servers", icon: Server },
  { label: "IT Infrastructure", to: "/services", icon: Layers },
  { label: "Software & Licensing", to: "/products/software", icon: AppWindow },
  { label: "IT Support", to: "/services/it-support", icon: Wrench },
];

function CybersecurityPage() {
  return (
    <PageShell>
      <CategoryHero
        eyebrow="Services"
        title="Cybersecurity Services & Solutions"
        tagline="Protect your business, network, systems and data with professional cybersecurity services and enterprise security solutions from Evertech Corporation."
        image={heroImg}
        breadcrumb={[
          { label: "Home", to: "/" },
          { label: "Services", to: "/services" },
          { label: "Cybersecurity Services", to: "/cybersecurity-services" },
        ]}
      />

      <section className="bg-white py-20 md:py-28">
        <div className="container-x grid md:grid-cols-3 gap-12">
          <div className="md:col-span-2">
            <span className="eyebrow"><span className="h-px w-8 bg-[var(--steel)]" /> Overview</span>
            <h2 className="mt-5 text-3xl md:text-4xl font-bold text-[var(--navy-deep)] leading-tight">
              Enterprise Cybersecurity for Your Business
            </h2>
            <p className="mt-5 text-lg text-[var(--navy-deep)] leading-relaxed">
              Evertech Corporation provides cybersecurity services and security solutions for businesses across Pakistan. We help organizations identify security risks, strengthen IT infrastructure and deploy practical security controls across networks, servers, endpoints and business systems.
            </p>
            <p className="mt-4 text-muted-foreground leading-relaxed">
              Based in Lahore, Pakistan — serving businesses across Pakistan.
            </p>
          </div>
          <div>
            <h3 className="text-[10px] uppercase tracking-[0.2em] font-semibold text-[var(--steel)]">Industries served</h3>
            <ul className="mt-4 space-y-2">
              {industries.map((i) => (
                <li key={i} className="flex items-center gap-3 text-sm text-[var(--navy-deep)] font-medium border-b border-border pb-2">
                  <span className="h-1 w-3 bg-[var(--steel)]" /> {i}
                </li>
              ))}
            </ul>
          </div>
        </div>
      </section>

      <section className="bg-[var(--surface)] py-20 md:py-28">
        <div className="container-x">
          <div className="max-w-3xl">
            <span className="eyebrow"><span className="h-px w-8 bg-[var(--steel)]" /> What's included</span>
            <h2 className="mt-5 text-3xl md:text-4xl font-bold text-[var(--navy-deep)] leading-tight">Security, written down.</h2>
          </div>
          <div className="mt-12 grid sm:grid-cols-2 gap-px bg-border border border-border">
            {included.map((item, idx) => (
              <div key={item.title} className="bg-white p-6 flex items-start gap-4">
                <CheckCircle2 className="h-5 w-5 text-[var(--steel)] shrink-0 mt-0.5" />
                <div>
                  <h3 className="text-[var(--navy-deep)] font-semibold">
                    {String(idx + 1).padStart(2, "0")} — {item.title}
                  </h3>
                  <p className="mt-2 text-sm text-muted-foreground leading-relaxed">{item.desc}</p>
                </div>
              </div>
            ))}
          </div>
        </div>
      </section>

      <section className="bg-white py-20 md:py-28">
        <div className="container-x">
          <div className="max-w-3xl">
            <span className="eyebrow"><span className="h-px w-8 bg-[var(--steel)]" /> How we deliver</span>
            <h2 className="mt-5 text-3xl md:text-4xl font-bold text-[var(--navy-deep)] leading-tight">A four-step cybersecurity engagement.</h2>
          </div>
          <div className="mt-14 grid md:grid-cols-2 lg:grid-cols-4 gap-px bg-border border border-border">
            {process.map((p) => (
              <div key={p.step} className="bg-white p-7">
                <div className="text-3xl font-bold font-display text-[var(--steel)]">{p.step}</div>
                <h3 className="mt-4 text-lg font-bold text-[var(--navy-deep)]">{p.title}</h3>
                <p className="mt-3 text-sm text-muted-foreground leading-relaxed">{p.desc}</p>
              </div>
            ))}
          </div>
        </div>
      </section>

      <section className="bg-[var(--navy-deep)] text-white py-20">
        <div className="container-x grid md:grid-cols-[1fr_auto] items-center gap-8">
          <div>
            <h2 className="text-3xl md:text-4xl font-bold leading-tight">Strengthen Your Cybersecurity</h2>
            <p className="mt-3 text-white/70 max-w-xl">
              Looking for cybersecurity services in Pakistan or Lahore? Talk to Evertech Corporation about your organization's security requirements and find the right security solutions for your business.
            </p>
          </div>
          <Link
            to="/quote"
            search={{ type: "service", service: "cybersecurity-services" }}
            className="inline-flex items-center gap-2 rounded-sm bg-[var(--steel)] px-7 py-4 text-sm font-semibold text-white hover:brightness-110 transition w-fit"
          >
            Request a Cybersecurity Consultation <ArrowRight className="h-4 w-4" />
          </Link>
        </div>
      </section>

      <section className="bg-[var(--surface)] py-16 border-t border-border">
        <div className="container-x">
          <h2 className="text-[10px] uppercase tracking-[0.2em] font-semibold text-[var(--steel)] mb-6">Related services & solutions</h2>
          <div className="grid sm:grid-cols-2 md:grid-cols-3 gap-3">
            {related.map((r) => (
              <a key={r.label} href={r.to} className="flex items-center gap-3 p-4 bg-white border border-border hover:border-[var(--steel)] transition-colors">
                <r.icon className="h-5 w-5 text-[var(--steel)]" />
                <span className="text-sm font-medium text-[var(--navy-deep)]">{r.label}</span>
              </a>
            ))}
          </div>
        </div>
      </section>
    </PageShell>
  );
}
