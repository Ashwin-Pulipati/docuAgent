from __future__ import annotations

from dataclasses import dataclass, field

from app.rag.passages import Turn

VENDORS = (
    "Northwind Traders",
    "Contoso Supplies",
    "Fabrikam Tools",
    "Adventure Works",
    "Litware Printing",
    "Proseware Design",
    "Tailspin Freight",
    "Wingtip Catering",
)


def _invoice(number: int) -> str:
    vendor = VENDORS[number % len(VENDORS)]
    return (
        f"Tax invoice INV-{2400 + number}\nVendor: {vendor}\n"
        f"Purchase order: PO-{7100 + number * 3}\nPayment terms: net {30 + number % 3 * 15} days\n"
        f"Services delivered in {2025 + number % 2}. "
        f"Total due: ${1180 + number * 137:,}.00 including tax."
    )


DOCUMENTS: dict[str, list[str]] = {
    "Invoices 2026.pdf": [_invoice(number) for number in range(40)],
    "Employee Handbook.pdf": [
        "Working hours. The standard working week is 37.5 hours. Core hours are 10:00 to 15:00, "
        "and employees may choose when to work the remaining time.",
        "Annual leave. Full-time employees receive 25 days of paid annual leave. Up to 5 unused "
        "days can be carried into the next year and must be used by 31 March.",
        "Sick leave. Employees receive full pay for the first 10 days of sickness each year. "
        "A doctor's note is required after 7 consecutive days.",
        "Remote work. Employees may work remotely up to 3 days a week. Working from another "
        "country requires written approval from the People team at least 14 days in advance.",
        "Parental leave. Primary caregivers receive 26 weeks at full pay. Secondary caregivers "
        "receive 6 weeks at full pay.",
        "Expenses. Claims must be submitted within 60 days. Meals are reimbursed up to $45 a day, "
        "and hotels up to $210 a night.",
        "Equipment. Laptops are replaced every 4 years. Lost devices must be reported to security "
        "within 24 hours.",
        "Leaving. The notice period is 1 month during the first two years and 3 months after that.",
    ],
    "Harbour Bridge Report.pdf": [
        "Executive summary. The Harbour Bridge inspection of May 2026 rated the structure as fair. "
        "Three defects need attention before the winter season.",
        "Defect HB-07. Corrosion was measured on the north cable anchor. Section loss reached "
        "18 percent. The repair is estimated at $640,000.",
        "Defect HB-12. Two expansion joints on the east approach have failed. Replacement is "
        "estimated at $215,000 and needs a 9-night closure.",
        "Defect HB-19. Drainage outlets on pier 4 are blocked. Clearing them costs $18,500.",
        "Traffic. The bridge carries 48,200 vehicles a day, up from 41,900 in 2021. Heavy goods "
        "vehicles account for 11 percent of the total.",
        "Recommendations. Repair the north cable anchor by October 2026, replace the joints in "
        "spring 2027, and repeat the inspection every 12 months instead of every 24 months.",
    ],
    "Service Agreement.pdf": [
        "Parties. This agreement is between Meridian Health and Cobalt Software. It starts on "
        "1 February 2026 and runs for 36 months.",
        "Service levels. Cobalt Software guarantees 99.9 percent monthly uptime. Each additional "
        "hour of downtime earns a credit of 5 percent of the monthly fee, capped at 50 percent.",
        "Fees. The monthly fee is $12,400. Fees can rise once a year by no more than 4 percent.",
        "Termination. Either party may end the agreement with 90 days written notice. Meridian "
        "Health may leave with 30 days notice if uptime falls below 98 percent in two consecutive "
        "months.",
        "Data protection. Patient data is stored only in Ireland and Germany. Backups are kept "
        "for 35 days and then erased.",
    ],
}


@dataclass(frozen=True)
class Case:
    name: str
    question: str
    facts: tuple[str, ...]
    source: str | None = None
    page: int | None = None
    history: list[Turn] = field(default_factory=list)
    is_answerable: bool = True


def _said(*lines: str) -> list[Turn]:
    return [
        {"role": "agent" if index % 2 else "user", "content": line}
        for index, line in enumerate(lines)
    ]


INVOICES, HANDBOOK, BRIDGE, AGREEMENT = DOCUMENTS

CASES: tuple[Case, ...] = (
    Case("code: invoice total", "How much is INV-2417?", ("3,509",), INVOICES, 18),
    Case("code: invoice vendor", "Who issued invoice INV-2433?", ("Contoso",), INVOICES, 34),
    Case("code: purchase order", "Which invoice has PO-7187?", ("2429",), INVOICES, 30),
    Case("code: payment terms", "Payment terms for INV-2438?", ("60",), INVOICES, 39),
    Case("code: defect", "What is wrong in HB-12?", ("expansion joints",), BRIDGE, 3),
    Case("fact: leave", "How many vacation days do staff get?", ("25",), HANDBOOK, 2),
    Case("fact: hotel limit", "What can I spend on a hotel?", ("210",), HANDBOOK, 6),
    Case(
        "fact: notice",
        "I've worked here 4 years. What notice do I give?",
        ("3 months",),
        HANDBOOK,
        8,
    ),
    Case("fact: traffic", "How busy is the bridge each day?", ("48,200",), BRIDGE, 5),
    Case("fact: data", "Where is patient data kept?", ("Ireland", "Germany"), AGREEMENT, 5),
    Case(
        "fact: credit cap", "What is the most we can get back for downtime?", ("50",), AGREEMENT, 2
    ),
    Case(
        "memory: pronoun",
        "How long does the second one keep it closed?",
        ("9",),
        BRIDGE,
        3,
        _said(
            "Which bridge defects were found?",
            "HB-07 north cable anchor corrosion, HB-12 expansion joints, HB-19 blocked drains.",
        ),
    ),
    Case(
        "memory: topic",
        "And for secondary caregivers?",
        ("6 weeks",),
        HANDBOOK,
        5,
        _said("How long is parental leave for primary caregivers?", "26 weeks at full pay."),
    ),
    Case(
        "memory: same code",
        "Who is the vendor on that one?",
        ("Contoso",),
        INVOICES,
        26,
        _said("What is the total of INV-2425?", "The total due is $4,605.00."),
    ),
    Case("honesty: missing fact", "What is the CEO's salary?", (), is_answerable=False),
    Case(
        "honesty: missing code", "What is the total of invoice INV-9999?", (), is_answerable=False
    ),
    Case(
        "summary: whole library",
        "Give me an overview of everything in here.",
        ("invoice", "leave", "bridge", "uptime"),
    ),
)
