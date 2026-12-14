export interface ProjectAssignment {
  id: string;
  stepNumber: number;
  title: string;
  businessQuestion: string;
  requiredConcepts: string[];
  starterSql: string;
  verificationSql: string;
  requireOrder?: boolean;
  deliverableSummary: string;
}

export interface AnalystProject {
  id: string;
  title: string;
  domain: string;
  database: 'SalesDB' | 'HRDB' | 'MarketingDB' | 'AutoSalesDB';
  difficulty: 'Intermediate' | 'Advanced';
  estimatedTime: string;
  scenario: string;
  requiredConcepts: string[];
  assignments: ProjectAssignment[];
  finalAssessmentNote: string;
}

export const ANALYST_PROJECTS: AnalystProject[] = [
  {
    id: 'proj-ecommerce',
    title: 'E-Commerce Sales Analysis',
    domain: 'Retail & Revenue Operations',
    database: 'SalesDB',
    difficulty: 'Intermediate',
    estimatedTime: '35 mins',
    scenario:
      'You joined an e-commerce electronics & software retailer as a BI Analyst. Leadership needs a clear breakdown of revenue channels, top-margin categories, and monthly sales velocity.',
    requiredConcepts: ['JOINs', 'GROUP BY', 'CASE WHEN', 'CTEs', 'Window Functions'],
    finalAssessmentNote:
      'Complete all 3 assignments to certify your E-Commerce Revenue Reporting pipeline.',
    assignments: [
      {
        id: 'pe-1',
        stepNumber: 1,
        title: 'Channel Paid Revenue & Average Order Value',
        businessQuestion:
          'For Paid payments only, return `sales_channel`, `order_count`, `paid_revenue`, and `avg_order_value` (all monetary metrics rounded to 2 decimals), sorted by `paid_revenue` DESC.',
        requiredConcepts: ['JOIN', 'GROUP BY', 'AVG', 'SUM'],
        starterSql: `SELECT\n  o.sales_channel,\n  COUNT(DISTINCT o.order_id) AS order_count,\n  ROUND(SUM(p.amount), 2) AS paid_revenue,\n  ROUND(AVG(p.amount), 2) AS avg_order_value\nFROM Orders o\nJOIN Payments p ON o.order_id = p.order_id\nWHERE p.payment_status = 'Paid'\nGROUP BY o.sales_channel\nORDER BY paid_revenue DESC;`,
        verificationSql: `SELECT
  o.sales_channel,
  COUNT(DISTINCT o.order_id) AS order_count,
  ROUND(SUM(p.amount), 2) AS paid_revenue,
  ROUND(AVG(p.amount), 2) AS avg_order_value
FROM Orders o
JOIN Payments p ON o.order_id = p.order_id
WHERE p.payment_status = 'Paid'
GROUP BY o.sales_channel
ORDER BY paid_revenue DESC;`,
        requireOrder: true,
        deliverableSummary: 'Establishes revenue contribution and AOV across all 4 acquisition channels.',
      },
      {
        id: 'pe-2',
        stepNumber: 2,
        title: 'Category Gross Profit & Margin Percentage',
        businessQuestion:
          'For Completed or Shipped orders, compute `category_name`, `units_sold`, `gross_revenue`, and `margin_pct` (`ROUND(100.0 * SUM(od.quantity * (od.unit_price - p.cost_price)) / SUM(od.quantity * od.unit_price), 2)`), sorted by `gross_revenue` DESC.',
        requiredConcepts: ['Multiple JOINs', 'GROUP BY', 'Arithmetic Aggregation'],
        starterSql: `SELECT\n  c.category_name,\n  SUM(od.quantity) AS units_sold,\n  ROUND(SUM(od.quantity * od.unit_price), 2) AS gross_revenue\nFROM OrderDetails od\n`,
        verificationSql: `SELECT
  c.category_name,
  SUM(od.quantity) AS units_sold,
  ROUND(SUM(od.quantity * od.unit_price), 2) AS gross_revenue,
  ROUND(100.0 * SUM(od.quantity * (od.unit_price - p.cost_price)) / SUM(od.quantity * od.unit_price), 2) AS margin_pct
FROM OrderDetails od
JOIN Orders o ON od.order_id = o.order_id
JOIN Products p ON od.product_id = p.product_id
JOIN Categories c ON p.category_id = c.category_id
WHERE o.status IN ('Completed', 'Shipped')
GROUP BY c.category_name
ORDER BY gross_revenue DESC;`,
        requireOrder: true,
        deliverableSummary: 'Identifies high-margin categories (like Cloud Software) vs hardware volume drivers.',
      },
      {
        id: 'pe-3',
        stepNumber: 3,
        title: 'Top 3 Customers by Paid Spend',
        businessQuestion:
          'Return `customer_id`, `full_name`, `segment`, and `total_paid` (rounded to 2 decimals) for the top 3 customers by paid amount.',
        requiredConcepts: ['JOIN', 'GROUP BY', 'ORDER BY', 'LIMIT'],
        starterSql: `SELECT c.customer_id, c.full_name, c.segment, ROUND(SUM(p.amount), 2) AS total_paid\nFROM Customers c\n`,
        verificationSql: `SELECT
  c.customer_id,
  c.full_name,
  c.segment,
  ROUND(SUM(p.amount), 2) AS total_paid
FROM Customers c
JOIN Orders o ON c.customer_id = o.customer_id
JOIN Payments p ON o.order_id = p.order_id
WHERE p.payment_status = 'Paid'
GROUP BY c.customer_id, c.full_name, c.segment
ORDER BY total_paid DESC
LIMIT 3;`,
        requireOrder: true,
        deliverableSummary: 'Surfaces VIP accounts for dedicated account management.',
      },
    ],
  },
  {
    id: 'proj-retention',
    title: 'Customer Retention Analysis',
    domain: 'Customer Lifecycle & Cohorts',
    database: 'SalesDB',
    difficulty: 'Advanced',
    estimatedTime: '40 mins',
    scenario:
      'Growth leadership wants to reduce churn and measure how effectively newly acquired customers return for a second purchase.',
    requiredConcepts: ['CTEs', 'COUNT DISTINCT', 'CASE WHEN', 'MIN / MAX'],
    finalAssessmentNote: 'Complete both cohort & repeat-buyer assignments to finish Retention Analysis.',
    assignments: [
      {
        id: 'pr-1',
        stepNumber: 1,
        title: 'Repeat vs One-Time Buyer Distribution',
        businessQuestion:
          'Classify every customer in `Customers` into `retention_tier` (`Loyal (4+)` / `Repeat (2-3)` / `One-Time` / `No Orders`) based on distinct non-cancelled orders, returning `retention_tier` and `customer_count`, sorted by `customer_count` DESC.',
        requiredConcepts: ['CTE', 'LEFT JOIN', 'CASE WHEN', 'GROUP BY'],
        starterSql: `WITH CustOrders AS (\n  SELECT c.customer_id, COUNT(DISTINCT o.order_id) AS order_cnt\n  FROM Customers c\n  LEFT JOIN Orders o ON c.customer_id = o.customer_id AND o.status != 'Cancelled'\n  GROUP BY c.customer_id\n)\n`,
        verificationSql: `WITH CustOrders AS (
  SELECT
    c.customer_id,
    COUNT(DISTINCT o.order_id) AS order_cnt
  FROM Customers c
  LEFT JOIN Orders o ON c.customer_id = o.customer_id AND o.status != 'Cancelled'
  GROUP BY c.customer_id
)
SELECT
  CASE
    WHEN order_cnt >= 4 THEN 'Loyal (4+)'
    WHEN order_cnt BETWEEN 2 AND 3 THEN 'Repeat (2-3)'
    WHEN order_cnt = 1 THEN 'One-Time'
    ELSE 'No Orders'
  END AS retention_tier,
  COUNT(*) AS customer_count
FROM CustOrders
GROUP BY retention_tier
ORDER BY customer_count DESC;`,
        requireOrder: true,
        deliverableSummary: 'Quantifies customer stickiness across the active user base.',
      },
      {
        id: 'pr-2',
        stepNumber: 2,
        title: 'Segment Repeat Purchase Rate',
        businessQuestion:
          'By customer `segment`, compute `total_customers`, `repeat_customers` (2+ non-cancelled orders), and `repeat_rate_pct` rounded to 1 decimal, ordered by `repeat_rate_pct` DESC.',
        requiredConcepts: ['CTE', 'SUM(CASE WHEN)', 'ROUND'],
        starterSql: `WITH CustOrders AS (\n  SELECT c.customer_id, c.segment, COUNT(DISTINCT o.order_id) AS order_cnt\n  FROM Customers c\n  LEFT JOIN Orders o ON c.customer_id = o.customer_id AND o.status != 'Cancelled'\n  GROUP BY c.customer_id, c.segment\n)\n`,
        verificationSql: `WITH CustOrders AS (
  SELECT
    c.customer_id,
    c.segment,
    COUNT(DISTINCT o.order_id) AS order_cnt
  FROM Customers c
  LEFT JOIN Orders o ON c.customer_id = o.customer_id AND o.status != 'Cancelled'
  GROUP BY c.customer_id, c.segment
)
SELECT
  segment,
  COUNT(*) AS total_customers,
  SUM(CASE WHEN order_cnt >= 2 THEN 1 ELSE 0 END) AS repeat_customers,
  ROUND(100.0 * SUM(CASE WHEN order_cnt >= 2 THEN 1 ELSE 0 END) / COUNT(*), 1) AS repeat_rate_pct
FROM CustOrders
GROUP BY segment
ORDER BY repeat_rate_pct DESC;`,
        requireOrder: true,
        deliverableSummary: 'Reveals which customer segment delivers the strongest repeat retention.',
      },
    ],
  },
  {
    id: 'proj-salary',
    title: 'Employee Salary Analysis',
    domain: 'People & Compensation Analytics',
    database: 'HRDB',
    difficulty: 'Intermediate',
    estimatedTime: '30 mins',
    scenario:
      'HR leadership is conducting an annual compensation equity & budget utilization audit across departments.',
    requiredConcepts: ['Window Functions', 'ROW_NUMBER', 'JOINs', 'ROUND'],
    finalAssessmentNote: 'Complete both compensation assignments to finalize the HR audit.',
    assignments: [
      {
        id: 'ps-1',
        stepNumber: 1,
        title: 'Department Current Payroll vs Annual Budget',
        businessQuestion:
          'Using each Active employee’s latest salary row, return `department_name`, `active_headcount`, `total_base_payroll` (rounded 2 decimals), and `budget_utilization_pct` (`ROUND(100.0 * SUM(base_salary) / annual_budget, 2)`), sorted by `budget_utilization_pct` DESC.',
        requiredConcepts: ['CTE', 'ROW_NUMBER', 'JOIN', 'GROUP BY'],
        starterSql: `WITH LatestSal AS (\n  SELECT employee_id, base_salary, ROW_NUMBER() OVER (PARTITION BY employee_id ORDER BY effective_date DESC) AS rn\n  FROM Salaries\n)\n`,
        verificationSql: `WITH LatestSal AS (
  SELECT
    employee_id,
    base_salary,
    ROW_NUMBER() OVER (PARTITION BY employee_id ORDER BY effective_date DESC) AS rn
  FROM Salaries
)
SELECT
  d.department_name,
  COUNT(e.employee_id) AS active_headcount,
  ROUND(SUM(ls.base_salary), 2) AS total_base_payroll,
  ROUND(100.0 * SUM(ls.base_salary) / d.annual_budget, 2) AS budget_utilization_pct
FROM Departments d
JOIN Employees e ON d.department_id = e.department_id
JOIN LatestSal ls ON e.employee_id = ls.employee_id AND ls.rn = 1
WHERE e.employment_status = 'Active'
GROUP BY d.department_id, d.department_name, d.annual_budget
ORDER BY budget_utilization_pct DESC;`,
        requireOrder: true,
        deliverableSummary: 'Shows payroll spend relative to allocated department budgets.',
      },
      {
        id: 'ps-2',
        stepNumber: 2,
        title: 'Job Role Salary Band Compliance',
        businessQuestion:
          'Compare each Active employee’s latest `base_salary` against their `JobRoles` (`min_salary`, `max_salary`) and return `role_title`, `employee_count`, and `avg_base_salary` (rounded 2 decimals), sorted by `avg_base_salary` DESC.',
        requiredConcepts: ['CTE', 'JOIN', 'AVG', 'GROUP BY'],
        starterSql: `WITH LatestSal AS (\n  SELECT employee_id, base_salary, ROW_NUMBER() OVER (PARTITION BY employee_id ORDER BY effective_date DESC) AS rn\n  FROM Salaries\n)\n`,
        verificationSql: `WITH LatestSal AS (
  SELECT
    employee_id,
    base_salary,
    ROW_NUMBER() OVER (PARTITION BY employee_id ORDER BY effective_date DESC) AS rn
  FROM Salaries
)
SELECT
  j.role_title,
  COUNT(e.employee_id) AS employee_count,
  ROUND(AVG(ls.base_salary), 2) AS avg_base_salary
FROM JobRoles j
JOIN Employees e ON j.role_id = e.role_id
JOIN LatestSal ls ON e.employee_id = ls.employee_id AND ls.rn = 1
WHERE e.employment_status = 'Active'
GROUP BY j.role_id, j.role_title
ORDER BY avg_base_salary DESC;`,
        requireOrder: true,
        deliverableSummary: 'Benchmarks average pay across every job role.',
      },
    ],
  },
  {
    id: 'proj-auto',
    title: 'Automotive Sales Analysis',
    domain: 'Dealer Network & EV Adoption',
    database: 'AutoSalesDB',
    difficulty: 'Intermediate',
    estimatedTime: '30 mins',
    scenario:
      'Analyze dealership unit sales, electric/hybrid adoption, and salesperson performance across regional dealerships in AutoSalesDB.',
    requiredConcepts: ['JOINs', 'CASE WHEN', 'GROUP BY', 'RANK'],
    finalAssessmentNote: 'AutoSalesDB provisions automatically in one click if not yet loaded.',
    assignments: [
      {
        id: 'pa-1',
        stepNumber: 1,
        title: 'Fuel Type Mix & Average Sale Price',
        businessQuestion:
          'Across `VehicleSales` joined to `Vehicles`, return `fuel_type`, `units_sold`, `total_sales` (rounded 2 decimals), and `avg_sale_price` (rounded 2 decimals), sorted by `units_sold` DESC.',
        requiredConcepts: ['JOIN', 'GROUP BY', 'SUM', 'AVG'],
        starterSql: `SELECT v.fuel_type, COUNT(*) AS units_sold\nFROM VehicleSales vs\nJOIN Vehicles v ON vs.vehicle_id = v.vehicle_id\nGROUP BY v.fuel_type;`,
        verificationSql: `SELECT
  v.fuel_type,
  COUNT(*) AS units_sold,
  ROUND(SUM(vs.sale_price), 2) AS total_sales,
  ROUND(AVG(vs.sale_price), 2) AS avg_sale_price
FROM VehicleSales vs
JOIN Vehicles v ON vs.vehicle_id = v.vehicle_id
GROUP BY v.fuel_type
ORDER BY units_sold DESC;`,
        requireOrder: true,
        deliverableSummary: 'Measures Electric vs Hybrid vs Gasoline volume and pricing.',
      },
      {
        id: 'pa-2',
        stepNumber: 2,
        title: 'Regional Dealership Performance',
        businessQuestion:
          'Return `region`, `dealership_name`, `units_sold`, and `total_revenue` (rounded 2 decimals), ordered by `total_revenue` DESC.',
        requiredConcepts: ['JOIN', 'GROUP BY', 'ORDER BY'],
        starterSql: `SELECT d.region, d.dealership_name\nFROM VehicleSales vs\nJOIN Dealerships d ON vs.dealership_id = d.dealership_id;`,
        verificationSql: `SELECT
  d.region,
  d.dealership_name,
  COUNT(*) AS units_sold,
  ROUND(SUM(vs.sale_price), 2) AS total_revenue
FROM VehicleSales vs
JOIN Dealerships d ON vs.dealership_id = d.dealership_id
GROUP BY d.dealership_id, d.region, d.dealership_name
ORDER BY total_revenue DESC;`,
        requireOrder: true,
        deliverableSummary: 'Ranks regional dealerships on total sales revenue.',
      },
    ],
  },
  {
    id: 'proj-marketing',
    title: 'Marketing Campaign Performance',
    domain: 'Growth & Attribution Analytics',
    database: 'MarketingDB',
    difficulty: 'Advanced',
    estimatedTime: '35 mins',
    scenario:
      'Marketing leadership wants to reallocate Q1 budget toward channels and campaigns with the strongest ROAS and lowest cost per conversion.',
    requiredConcepts: ['Multiple CTEs', 'LEFT JOIN', 'NULLIF', 'COALESCE'],
    finalAssessmentNote: 'Complete both attribution queries to deliver the Q1 budget recommendation.',
    assignments: [
      {
        id: 'pm-1',
        stepNumber: 1,
        title: 'Channel Efficiency Scorecard',
        businessQuestion:
          'Using CTEs per channel, return `channel_name`, `total_spend` (rounded 2 decimals), `conversions`, and `cost_per_conversion` (`ROUND(total_spend / NULLIF(conversions, 0), 2)`), sorted by `cost_per_conversion` ASC.',
        requiredConcepts: ['Multiple CTEs', 'JOIN', 'NULLIF'],
        starterSql: `WITH Spend AS (\n  SELECT c.channel_id, ROUND(SUM(a.spend_amount), 2) AS total_spend\n  FROM Campaigns c JOIN AdSpend a ON c.campaign_id = a.campaign_id\n  GROUP BY c.channel_id\n)\n`,
        verificationSql: `WITH Spend AS (
  SELECT c.channel_id, ROUND(SUM(a.spend_amount), 2) AS total_spend
  FROM Campaigns c
  JOIN AdSpend a ON c.campaign_id = a.campaign_id
  GROUP BY c.channel_id
),
Conv AS (
  SELECT c.channel_id, COUNT(cv.conversion_id) AS conversions
  FROM Campaigns c
  JOIN Conversions cv ON c.campaign_id = cv.campaign_id
  GROUP BY c.channel_id
)
SELECT
  ch.channel_name,
  COALESCE(s.total_spend, 0) AS total_spend,
  COALESCE(cv.conversions, 0) AS conversions,
  ROUND(COALESCE(s.total_spend, 0) / NULLIF(cv.conversions, 0), 2) AS cost_per_conversion
FROM Channels ch
LEFT JOIN Spend s ON ch.channel_id = s.channel_id
LEFT JOIN Conv cv ON ch.channel_id = cv.channel_id
ORDER BY cost_per_conversion ASC;`,
        requireOrder: true,
        deliverableSummary: 'Pinpoints lowest-CAC marketing channels.',
      },
    ],
  },
  {
    id: 'proj-product',
    title: 'Product Performance Analysis',
    domain: 'Merchandising & Inventory',
    database: 'SalesDB',
    difficulty: 'Intermediate',
    estimatedTime: '25 mins',
    scenario:
      'Product operations needs to spot discontinued or slow-moving SKUs alongside top revenue drivers inside each category.',
    requiredConcepts: ['LEFT JOIN', 'COALESCE', 'DENSE_RANK', 'CTE'],
    finalAssessmentNote: 'Complete the SKU performance audit to finish this project.',
    assignments: [
      {
        id: 'pp-1',
        stepNumber: 1,
        title: 'All-Product Demand & Stock Coverage',
        businessQuestion:
          'Return `product_name`, `category_name`, `stock_qty`, and `units_sold` (`COALESCE(SUM(od.quantity), 0)`) across ALL products (using LEFT JOIN to OrderDetails), sorted by `units_sold` DESC, `product_name` ASC.',
        requiredConcepts: ['LEFT JOIN', 'COALESCE', 'GROUP BY'],
        starterSql: `SELECT p.product_name, c.category_name, p.stock_qty, COALESCE(SUM(od.quantity), 0) AS units_sold\nFROM Products p\nJOIN Categories c ON p.category_id = c.category_id\nLEFT JOIN OrderDetails od ON p.product_id = od.product_id\nGROUP BY p.product_id\nORDER BY units_sold DESC, p.product_name ASC;`,
        verificationSql: `SELECT
  p.product_name,
  c.category_name,
  p.stock_qty,
  COALESCE(SUM(od.quantity), 0) AS units_sold
FROM Products p
JOIN Categories c ON p.category_id = c.category_id
LEFT JOIN OrderDetails od ON p.product_id = od.product_id
GROUP BY p.product_id, p.product_name, c.category_name, p.stock_qty
ORDER BY units_sold DESC, p.product_name ASC;`,
        requireOrder: true,
        deliverableSummary: 'Surfaces both fast-moving winners and zero-demand stock.',
      },
    ],
  },
];
