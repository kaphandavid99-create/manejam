"use client";

import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { BookOpen, ArrowRight, CheckCircle } from "lucide-react";
import { useState } from "react";

export type ModuleGuide = {
  id: string;
  title: string;
  description: string;
  icon: React.ReactNode;
  sections: {
    title: string;
    content: string;
    example?: string;
  }[];
};

const FEATURE_GUIDES: Record<string, ModuleGuide> = {
  students: {
    id: "students",
    title: "Student Management",
    description: "Manage student information, enrollment, and tracking",
    icon: <span className="text-2xl">👨‍🎓</span>,
    sections: [
      {
        title: "Adding New Students",
        content: "To add a new student, click the 'New Student' button. Fill in personal details like name, admission number, gender, and enrollment date. Assign the student to a class.",
        example: "Example: Admission No. ADM-2024-001, Name: John Doe",
      },
      {
        title: "Student Records",
        content: "View complete student profiles including contact information, enrollment history, and academic records. Update student information as needed.",
      },
      {
        title: "Class Assignment",
        content: "Students are automatically assigned to classes based on enrollment. You can view which class each student belongs to in their profile.",
      },
    ],
  },
  fees: {
    id: "fees",
    title: "Fee Management",
    description: "Track student fees, payments, and outstanding balances",
    icon: <span className="text-2xl">💰</span>,
    sections: [
      {
        title: "Fee Structures",
        content: "Create fee structures for different categories of students. Define the total amount due and any special considerations like scholarships or discounts.",
      },
      {
        title: "Recording Payments",
        content: "Record student fee payments with receipt numbers and payment methods. The system automatically updates outstanding balances.",
      },
      {
        title: "Tracking Balances",
        content: "View fee balances for all students. Identify students with outstanding fees and track payment progress.",
      },
    ],
  },
  sales: {
    id: "sales",
    title: "Sales Management",
    description: "Process and track business sales transactions",
    icon: <span className="text-2xl">🛒</span>,
    sections: [
      {
        title: "Creating Sales",
        content: "Create new sales transactions by selecting products, quantities, and prices. Apply discounts if applicable.",
      },
      {
        title: "Payment Processing",
        content: "Record payment methods and amounts. Track partial payments and outstanding balances for credit sales.",
      },
      {
        title: "Sales Reports",
        content: "View sales trends, top products, and revenue analysis. Use data to make informed business decisions.",
      },
    ],
  },
  inventory: {
    id: "inventory",
    title: "Inventory Management",
    description: "Track products, stock levels, and inventory movements",
    icon: <span className="text-2xl">📦</span>,
    sections: [
      {
        title: "Product Setup",
        content: "Add products with SKU, name, category, cost price, and selling price. Enable stock tracking for items to monitor.",
      },
      {
        title: "Stock Monitoring",
        content: "View current stock levels across all warehouses. Get alerts when stock falls below minimum levels.",
      },
      {
        title: "Stock Movements",
        content: "Track all additions to inventory through purchases and reductions through sales or adjustments.",
      },
    ],
  },
  expenses: {
    id: "expenses",
    title: "Expense Tracking",
    description: "Record and categorize business expenses",
    icon: <span className="text-2xl">📊</span>,
    sections: [
      {
        title: "Recording Expenses",
        content: "Add expenses with date, amount, category, and description. Optionally attach receipts for documentation.",
      },
      {
        title: "Expense Categories",
        content: "Create custom categories for different types of expenses (e.g., utilities, supplies, maintenance).",
      },
      {
        title: "Analysis & Reporting",
        content: "View expense trends and patterns. Identify spending areas and optimize budget allocation.",
      },
    ],
  },
};

export function FeatureGuideModal({ guideId, open, onClose }: {
  guideId: string;
  open: boolean;
  onClose: () => void;
}) {
  const guide = FEATURE_GUIDES[guideId];
  const [currentSection, setCurrentSection] = useState(0);

  if (!open || !guide) return null;

  const section = guide.sections[currentSection];

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4">
      <Card className="max-w-2xl w-full max-h-[90vh] overflow-y-auto">
        <CardHeader>
          <div className="flex items-center gap-4">
            {guide.icon}
            <div>
              <CardTitle>{guide.title}</CardTitle>
              <CardDescription>{guide.description}</CardDescription>
            </div>
          </div>
        </CardHeader>
        <CardContent className="space-y-6">
          <div>
            <h3 className="text-lg font-semibold mb-2">{section.title}</h3>
            <p className="text-muted-foreground mb-4">{section.content}</p>
            {section.example && (
              <div className="bg-muted p-4 rounded-lg border">
                <p className="text-sm font-medium mb-1">Example:</p>
                <p className="text-sm">{section.example}</p>
              </div>
            )}
          </div>

          <div>
            <div className="flex justify-between items-center mb-4">
              <span className="text-sm text-muted-foreground">
                Step {currentSection + 1} of {guide.sections.length}
              </span>
              <div className="flex gap-1">
                {guide.sections.map((_, i) => (
                  <div
                    key={i}
                    className={`h-1 w-8 rounded-full transition-colors ${
                      i === currentSection ? "bg-primary" : "bg-muted"
                    }`}
                  />
                ))}
              </div>
            </div>
            <div className="flex gap-2 justify-between">
              <Button
                variant="outline"
                onClick={() => setCurrentSection(Math.max(0, currentSection - 1))}
                disabled={currentSection === 0}
              >
                Previous
              </Button>
              {currentSection === guide.sections.length - 1 ? (
                <Button onClick={onClose} className="gap-2">
                  <CheckCircle className="size-4" /> Got it!
                </Button>
              ) : (
                <Button
                  onClick={() => setCurrentSection(currentSection + 1)}
                  className="gap-2"
                >
                  Next <ArrowRight className="size-4" />
                </Button>
              )}
            </div>
          </div>
        </CardContent>
      </Card>
    </div>
  );
}

export function FeatureGuides() {
  const [openGuide, setOpenGuide] = useState<string | null>(null);

  return (
    <>
      <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-3">
        {Object.values(FEATURE_GUIDES).map((guide) => (
          <Card key={guide.id} className="cursor-pointer hover:border-primary transition-colors">
            <CardHeader>
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-3">
                  {guide.icon}
                  <div>
                    <CardTitle className="text-base">{guide.title}</CardTitle>
                    <CardDescription className="text-xs">{guide.description}</CardDescription>
                  </div>
                </div>
              </div>
            </CardHeader>
            <CardContent>
              <Button
                variant="outline"
                size="sm"
                className="w-full"
                onClick={() => setOpenGuide(guide.id)}
              >
                <BookOpen className="size-4 mr-2" /> Learn More
              </Button>
            </CardContent>
          </Card>
        ))}
      </div>

      {openGuide && (
        <FeatureGuideModal
          guideId={openGuide}
          open={true}
          onClose={() => setOpenGuide(null)}
        />
      )}
    </>
  );
}
