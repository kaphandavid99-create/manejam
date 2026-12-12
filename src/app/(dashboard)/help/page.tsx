import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import Link from "next/link";
import { Lightbulb, Zap, Users, TrendingUp, AlertCircle } from "lucide-react";

export const metadata = { title: "Help & Guides" };

export default function HelpPage() {
  return (
    <div className="space-y-8">
      {/* Header */}
      <div>
        <h1 className="text-3xl font-bold tracking-tight">Help & Guides</h1>
        <p className="mt-2 text-muted-foreground max-w-2xl">
          Welcome to Manejam! This modern management system helps you run schools and businesses efficiently.
          Learn how to use each feature to maximize productivity.
        </p>
      </div>

      {/* Quick Start Section */}
      <section className="space-y-4">
        <h2 className="text-xl font-semibold flex items-center gap-2">
          <Zap className="size-5" /> Quick Start
        </h2>
        <div className="grid gap-4 md:grid-cols-2">
          <Card>
            <CardHeader>
              <CardTitle className="text-lg">Getting Started</CardTitle>
              <CardDescription>First time here? Start here</CardDescription>
            </CardHeader>
            <CardContent className="space-y-4">
              <p className="text-sm text-muted-foreground">
                Manejam is a unified platform for managing schools and businesses. Set up your organization, add users, and start managing your operations.
              </p>
              <Link href="/onboarding">
                <Button className="w-full">Go to Onboarding</Button>
              </Link>
            </CardContent>
          </Card>

          <Card>
            <CardHeader>
              <CardTitle className="text-lg">What Can You Do?</CardTitle>
              <CardDescription>Overview of main features</CardDescription>
            </CardHeader>
            <CardContent>
              <ul className="space-y-2 text-sm text-muted-foreground">
                <li>✓ Manage students and classes</li>
                <li>✓ Track fees and payments</li>
                <li>✓ Run sales and inventory</li>
                <li>✓ Monitor expenses</li>
                <li>✓ Generate reports</li>
              </ul>
            </CardContent>
          </Card>
        </div>
      </section>

      {/* School Module */}
      <section className="space-y-4">
        <h2 className="text-xl font-semibold flex items-center gap-2">
          <Users className="size-5" /> School Management
        </h2>
        <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-3">
          <Card>
            <CardHeader>
              <CardTitle className="text-base">Students</CardTitle>
            </CardHeader>
            <CardContent className="space-y-3">
              <p className="text-sm text-muted-foreground">
                Manage student records, admissions, enrollments, and academic information all in one place.
              </p>
              <div className="bg-muted p-3 rounded text-xs">
                <strong>How to use:</strong>
                <ol className="mt-2 space-y-1">
                  <li>1. Go to Students → View all students</li>
                  <li>2. Click &quot;New Student&quot; to add</li>
                  <li>3. Fill in personal details</li>
                  <li>4. Assign to a class</li>
                </ol>
              </div>
              <Link href="/dashboard/school/students">
                <Button size="sm" variant="outline" className="w-full">
                  Manage Students
                </Button>
              </Link>
            </CardContent>
          </Card>

          <Card>
            <CardHeader>
              <CardTitle className="text-base">Fees</CardTitle>
            </CardHeader>
            <CardContent className="space-y-3">
              <p className="text-sm text-muted-foreground">
                Set up fee structures, track payments, manage scholarships, and monitor outstanding balances.
              </p>
              <div className="bg-muted p-3 rounded text-xs">
                <strong>Key features:</strong>
                <ul className="mt-2 space-y-1">
                  <li>• Create fee structures</li>
                  <li>• Record payments</li>
                  <li>• Apply discounts/scholarships</li>
                  <li>• Payment tracking</li>
                </ul>
              </div>
              <Link href="/dashboard/school/fees">
                <Button size="sm" variant="outline" className="w-full">
                  Manage Fees
                </Button>
              </Link>
            </CardContent>
          </Card>

          <Card>
            <CardHeader>
              <CardTitle className="text-base">Attendance</CardTitle>
            </CardHeader>
            <CardContent className="space-y-3">
              <p className="text-sm text-muted-foreground">
                Mark student attendance daily and track attendance patterns and reports.
              </p>
              <div className="bg-muted p-3 rounded text-xs">
                <strong>Tips:</strong>
                <ul className="mt-2 space-y-1">
                  <li>• Mark attendance daily</li>
                  <li>• View trends and reports</li>
                  <li>• Generate absence reports</li>
                </ul>
              </div>
              <Link href="/dashboard/school/attendance">
                <Button size="sm" variant="outline" className="w-full">
                  Attendance
                </Button>
              </Link>
            </CardContent>
          </Card>
        </div>
      </section>

      {/* Business Module */}
      <section className="space-y-4">
        <h2 className="text-xl font-semibold flex items-center gap-2">
          <TrendingUp className="size-5" /> Business Management
        </h2>
        <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-3">
          <Card>
            <CardHeader>
              <CardTitle className="text-base">Products</CardTitle>
            </CardHeader>
            <CardContent className="space-y-3">
              <p className="text-sm text-muted-foreground">
                Manage product catalog, pricing, and categories. Track SKUs and cost information.
              </p>
              <div className="bg-muted p-3 rounded text-xs">
                <strong>Quick setup:</strong>
                <ol className="mt-2 space-y-1">
                  <li>1. Create product categories</li>
                  <li>2. Add products with SKU</li>
                  <li>3. Set cost & selling prices</li>
                  <li>4. Enable stock tracking</li>
                </ol>
              </div>
              <Link href="/dashboard/business/products">
                <Button size="sm" variant="outline" className="w-full">
                  Manage Products
                </Button>
              </Link>
            </CardContent>
          </Card>

          <Card>
            <CardHeader>
              <CardTitle className="text-base">Sales</CardTitle>
            </CardHeader>
            <CardContent className="space-y-3">
              <p className="text-sm text-muted-foreground">
                Process sales transactions, track customer purchases, and manage payment collection.
              </p>
              <div className="bg-muted p-3 rounded text-xs">
                <strong>Workflow:</strong>
                <ul className="mt-2 space-y-1">
                  <li>• Create sales invoice</li>
                  <li>• Add items & quantities</li>
                  <li>• Apply discounts</li>
                  <li>• Record payment</li>
                </ul>
              </div>
              <Link href="/dashboard/business/sales">
                <Button size="sm" variant="outline" className="w-full">
                  Manage Sales
                </Button>
              </Link>
            </CardContent>
          </Card>

          <Card>
            <CardHeader>
              <CardTitle className="text-base">Inventory</CardTitle>
            </CardHeader>
            <CardContent className="space-y-3">
              <p className="text-sm text-muted-foreground">
                Monitor stock levels, low stock alerts, and inventory movements across warehouses.
              </p>
              <div className="bg-muted p-3 rounded text-xs">
                <strong>Monitor:</strong>
                <ul className="mt-2 space-y-1">
                  <li>• Real-time stock levels</li>
                  <li>• Low stock alerts</li>
                  <li>• Stock movements</li>
                  <li>• Warehouse tracking</li>
                </ul>
              </div>
              <Link href="/dashboard/business/products">
                <Button size="sm" variant="outline" className="w-full">
                  View Inventory
                </Button>
              </Link>
            </CardContent>
          </Card>

          <Card>
            <CardHeader>
              <CardTitle className="text-base">Purchases</CardTitle>
            </CardHeader>
            <CardContent className="space-y-3">
              <p className="text-sm text-muted-foreground">
                Manage supplier purchases, purchase orders, and payment tracking.
              </p>
              <div className="bg-muted p-3 rounded text-xs">
                <strong>Process:</strong>
                <ul className="mt-2 space-y-1">
                  <li>• Create purchase orders</li>
                  <li>• Select suppliers</li>
                  <li>• Track deliveries</li>
                  <li>• Manage payments</li>
                </ul>
              </div>
              <Link href="/dashboard/business/purchases">
                <Button size="sm" variant="outline" className="w-full">
                  Manage Purchases
                </Button>
              </Link>
            </CardContent>
          </Card>

          <Card>
            <CardHeader>
              <CardTitle className="text-base">Expenses</CardTitle>
            </CardHeader>
            <CardContent className="space-y-3">
              <p className="text-sm text-muted-foreground">
                Record business expenses by category and track spending patterns.
              </p>
              <div className="bg-muted p-3 rounded text-xs">
                <strong>Tips:</strong>
                <ul className="mt-2 space-y-1">
                  <li>• Use categories</li>
                  <li>• Attach receipts</li>
                  <li>• Review trends</li>
                  <li>• Optimize budget</li>
                </ul>
              </div>
              <Link href="/dashboard/business/expenses">
                <Button size="sm" variant="outline" className="w-full">
                  Manage Expenses
                </Button>
              </Link>
            </CardContent>
          </Card>

          <Card>
            <CardHeader>
              <CardTitle className="text-base">Customers</CardTitle>
            </CardHeader>
            <CardContent className="space-y-3">
              <p className="text-sm text-muted-foreground">
                Manage customer information, credit limits, and sales history.
              </p>
              <div className="bg-muted p-3 rounded text-xs">
                <strong>Manage:</strong>
                <ul className="mt-2 space-y-1">
                  <li>• Customer profiles</li>
                  <li>• Credit limits</li>
                  <li>• Contact info</li>
                  <li>• Sales history</li>
                </ul>
              </div>
              <Link href="/dashboard/business/customers">
                <Button size="sm" variant="outline" className="w-full">
                  Manage Customers
                </Button>
              </Link>
            </CardContent>
          </Card>
        </div>
      </section>

      {/* Best Practices */}
      <section className="space-y-4">
        <h2 className="text-xl font-semibold flex items-center gap-2">
          <Lightbulb className="size-5" /> Best Practices
        </h2>
        <div className="grid gap-4 md:grid-cols-2">
          <Card>
            <CardHeader>
              <CardTitle className="text-base">Data Entry</CardTitle>
            </CardHeader>
            <CardContent className="text-sm text-muted-foreground space-y-2">
              <p>✓ Use consistent naming conventions</p>
              <p>✓ Double-check amounts before saving</p>
              <p>✓ Regularly update student/product info</p>
              <p>✓ Keep receipts for all transactions</p>
            </CardContent>
          </Card>

          <Card>
            <CardHeader>
              <CardTitle className="text-base">Security</CardTitle>
            </CardHeader>
            <CardContent className="text-sm text-muted-foreground space-y-2">
              <p>✓ Use strong passwords</p>
              <p>✓ Enable two-factor authentication</p>
              <p>✓ Regularly review access logs</p>
              <p>✓ Backup important data regularly</p>
            </CardContent>
          </Card>

          <Card>
            <CardHeader>
              <CardTitle className="text-base">Financial Management</CardTitle>
            </CardHeader>
            <CardContent className="text-sm text-muted-foreground space-y-2">
              <p>✓ Reconcile accounts regularly</p>
              <p>✓ Set up payment reminders</p>
              <p>✓ Monitor cash flow trends</p>
              <p>✓ Review profit margins</p>
            </CardContent>
          </Card>

          <Card>
            <CardHeader>
              <CardTitle className="text-base">Reporting</CardTitle>
            </CardHeader>
            <CardContent className="text-sm text-muted-foreground space-y-2">
              <p>✓ Generate monthly reports</p>
              <p>✓ Compare trends over time</p>
              <p>✓ Use data for decision making</p>
              <p>✓ Share reports with stakeholders</p>
            </CardContent>
          </Card>
        </div>
      </section>

      {/* Support */}
      <Card className="border-blue-200 bg-blue-50">
        <CardHeader>
          <CardTitle className="flex items-center gap-2 text-blue-900">
            <AlertCircle className="size-5" /> Need Help?
          </CardTitle>
        </CardHeader>
        <CardContent className="text-blue-900">
          <p className="mb-4">If you need additional support or have questions about specific features:</p>
          <div className="space-y-2">
            <p>📧 Email us at support@manejam.com</p>
            <p>💬 Use the in-app chat for quick answers</p>
            <p>📚 Check our documentation wiki</p>
          </div>
        </CardContent>
      </Card>
    </div>
  );
}
