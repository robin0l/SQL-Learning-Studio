export interface PracticeChallenge {
  id: string;
  moduleId: string;
  moduleNumber: number;
  moduleTitle: string;
  lessonId: string;
  title: string;
  difficulty: 'Beginner' | 'Intermediate' | 'Advanced' | 'Interview';
  database: 'SalesDB' | 'HRDB' | 'MarketingDB';
  relevantTables: string[];
  concepts: string[];
  businessContext: string;
  problemStatement: string;
  expectedOutputDescription: string;
  requireOrder?: boolean;
  starterSql: string;
  solutionSql: string;
  hints: [string, string, string];
  explanation: string;
}

export const PRACTICE_CHALLENGES: PracticeChallenge[] = [
  {
    id: 'ch-13',
    moduleId: 'mod-1',
    moduleNumber: 1,
    moduleTitle: 'SQL Basics',
    lessonId: 'm1-l1',
    title: 'Distinct Enterprise Customer Geographies',
    difficulty: 'Beginner',
    database: 'SalesDB',
    relevantTables: ['Customers'],
    concepts: ['SELECT', 'DISTINCT', 'WHERE', 'ORDER BY'],
    businessContext:
      'Sales Operations wants a clean list of unique country and city markets where Enterprise accounts already exist.',
    problemStatement:
      "Return unique combinations of `country` and `city` for customers where `segment = 'Enterprise'`. Sort alphabetically by `country` ASC, then `city` ASC.",
    expectedOutputDescription: 'Columns: country, city. Unique rows sorted alphabetically.',
    requireOrder: true,
    starterSql: `-- Write your SQLite query here\nSELECT DISTINCT \nFROM Customers\nWHERE `,
    solutionSql: `SELECT DISTINCT
  country,
  city
FROM Customers
WHERE segment = 'Enterprise'
ORDER BY country ASC, city ASC;`,
    hints: [
      'Use DISTINCT after SELECT to eliminate duplicate country-city pairs.',
      "Filter `WHERE segment = 'Enterprise'` and apply `ORDER BY country ASC, city ASC`.",
      "SELECT DISTINCT country, city FROM Customers WHERE segment = 'Enterprise' ORDER BY country ASC, city ASC;",
    ],
    explanation:
      'SELECT DISTINCT removes duplicate combinations across all selected columns. Writing `GROUP BY country, city` without aggregates also deduplicates rows and is accepted as an equivalent SQL pattern.',
  },
  {
    id: 'ch-1',
    moduleId: 'mod-1',
    moduleNumber: 1,
    moduleTitle: 'SQL Basics',
    lessonId: 'm1-l2',
    title: 'Active High-Value Products in Laptops & Monitors',
    difficulty: 'Beginner',
    database: 'SalesDB',
    relevantTables: ['Products', 'Categories'],
    concepts: ['SELECT', 'WHERE', 'IN', 'ORDER BY'],
    businessContext: 'Merchandising is auditing premium hardware inventory before a seasonal promotion.',
    problemStatement:
      'List `product_name`, `sku`, and `unit_price` for all active products (`is_active = 1`) with `unit_price >= 700` in categories 1 or 2. Sort by `unit_price` descending.',
    expectedOutputDescription: 'Columns: product_name, sku, unit_price. Sorted highest price first.',
    requireOrder: true,
    starterSql: `-- Write your SQLite query here\nSELECT \nFROM Products\nWHERE `,
    solutionSql: `SELECT product_name, sku, unit_price
FROM Products
WHERE is_active = 1
  AND category_id IN (1, 2)
  AND unit_price >= 700
ORDER BY unit_price DESC;`,
    hints: [
      'Filter using three conditions combined with AND: active flag, category list, and price threshold.',
      'Use `category_id IN (1, 2)` and `is_active = 1` on the Products table.',
      'SELECT product_name, sku, unit_price FROM Products WHERE is_active = 1 AND category_id IN (1, 2) AND unit_price >= 700 ORDER BY unit_price DESC;',
    ],
    explanation:
      '`IN (1, 2)` is a concise alternative to `(category_id = 1 OR category_id = 2)` and avoids operator-precedence bugs when combined with `AND`. Either `IN` or parenthesized `OR` is logically equivalent.',
  },
  {
    id: 'ch-2',
    moduleId: 'mod-1',
    moduleNumber: 1,
    moduleTitle: 'SQL Basics',
    lessonId: 'm1-l2',
    title: 'Employees Missing Performance Ratings',
    difficulty: 'Beginner',
    database: 'HRDB',
    relevantTables: ['Employees', 'Departments'],
    concepts: ['IS NULL', 'INNER JOIN', 'WHERE'],
    businessContext: 'People Ops needs to follow up with managers whose active team members lack a review score.',
    problemStatement:
      'Return `full_name`, `department_name`, and `hire_date` for all `Active` employees whose `performance_rating` is NULL. Sort by `hire_date` ascending.',
    expectedOutputDescription: 'Columns: full_name, department_name, hire_date.',
    requireOrder: true,
    starterSql: `SELECT e.full_name, d.department_name, e.hire_date\nFROM Employees e\nJOIN Departments d ON e.department_id = d.department_id\nWHERE `,
    solutionSql: `SELECT e.full_name, d.department_name, e.hire_date
FROM Employees e
JOIN Departments d ON e.department_id = d.department_id
WHERE e.employment_status = 'Active'
  AND e.performance_rating IS NULL
ORDER BY e.hire_date ASC;`,
    hints: [
      'Remember how SQL handles unknown/missing values—never use `= NULL`.',
      "Join Employees to Departments and filter `employment_status = 'Active'` AND `performance_rating IS NULL`.",
      "SELECT e.full_name, d.department_name, e.hire_date FROM Employees e JOIN Departments d ON e.department_id = d.department_id WHERE e.employment_status = 'Active' AND e.performance_rating IS NULL ORDER BY e.hire_date ASC;",
    ],
    explanation:
      'In three-valued SQL logic, comparing any value to NULL with `=` yields UNKNOWN rather than TRUE. You must always use `IS NULL` or `IS NOT NULL` when checking missing values.',
  },
  {
    id: 'ch-3',
    moduleId: 'mod-2',
    moduleNumber: 2,
    moduleTitle: 'SQL Aggregations',
    lessonId: 'm2-l1',
    title: 'Revenue Summary by Sales Channel',
    difficulty: 'Beginner',
    database: 'SalesDB',
    relevantTables: ['Orders', 'Payments'],
    concepts: ['JOIN', 'GROUP BY', 'COUNT', 'SUM', 'ROUND'],
    businessContext: 'Finance wants to compare settled cash collected across each sales channel.',
    problemStatement:
      'For `Paid` payments only, return `sales_channel`, `paid_orders` (count of orders), and `total_revenue` (sum of `amount` rounded to 2 decimals). Sort by `total_revenue` descending.',
    expectedOutputDescription: 'Columns: sales_channel, paid_orders, total_revenue.',
    requireOrder: true,
    starterSql: `SELECT\n  o.sales_channel,\n  COUNT(o.order_id) AS paid_orders,\n  ROUND(SUM(p.amount), 2) AS total_revenue\nFROM Orders o\nJOIN Payments p ON o.order_id = p.order_id\nWHERE `,
    solutionSql: `SELECT
  o.sales_channel,
  COUNT(o.order_id) AS paid_orders,
  ROUND(SUM(p.amount), 2) AS total_revenue
FROM Orders o
JOIN Payments p ON o.order_id = p.order_id
WHERE p.payment_status = 'Paid'
GROUP BY o.sales_channel
ORDER BY total_revenue DESC;`,
    hints: [
      "Filter `payment_status = 'Paid'` before grouping by `sales_channel`.",
      "Join `Orders` and `Payments` on `order_id`, apply `WHERE p.payment_status = 'Paid'`, then `GROUP BY o.sales_channel`.",
      "SELECT o.sales_channel, COUNT(o.order_id) AS paid_orders, ROUND(SUM(p.amount), 2) AS total_revenue FROM Orders o JOIN Payments p ON o.order_id = p.order_id WHERE p.payment_status = 'Paid' GROUP BY o.sales_channel ORDER BY total_revenue DESC;",
    ],
    explanation:
      'Filtering `WHERE p.payment_status = \'Paid\'` removes Failed, Refunded, and Pending payments before `GROUP BY` aggregates order counts and settled payment amounts per channel.',
  },
  {
    id: 'ch-4',
    moduleId: 'mod-2',
    moduleNumber: 2,
    moduleTitle: 'SQL Aggregations',
    lessonId: 'm2-l2',
    title: 'High-Spend Countries via HAVING',
    difficulty: 'Intermediate',
    database: 'SalesDB',
    relevantTables: ['Customers', 'Orders', 'Payments'],
    concepts: ['Multiple JOINs', 'GROUP BY', 'HAVING'],
    businessContext: 'Regional leadership wants to identify markets generating over $15,000 in paid revenue.',
    problemStatement:
      'Return `country`, `customer_count` (distinct customers with paid orders), and `paid_revenue` (rounded to 2 decimals) for countries with `SUM(p.amount) > 15000`. Sort by `paid_revenue` descending.',
    expectedOutputDescription: 'Columns: country, customer_count, paid_revenue.',
    requireOrder: true,
    starterSql: `SELECT\n  c.country,\n  COUNT(DISTINCT c.customer_id) AS customer_count,\n  ROUND(SUM(p.amount), 2) AS paid_revenue\nFROM Customers c\n`,
    solutionSql: `SELECT
  c.country,
  COUNT(DISTINCT c.customer_id) AS customer_count,
  ROUND(SUM(p.amount), 2) AS paid_revenue
FROM Customers c
JOIN Orders o ON c.customer_id = o.customer_id
JOIN Payments p ON o.order_id = p.order_id
WHERE p.payment_status = 'Paid'
GROUP BY c.country
HAVING SUM(p.amount) > 15000
ORDER BY paid_revenue DESC;`,
    hints: [
      'Use `COUNT(DISTINCT c.customer_id)` so repeat buyers are counted once per country.',
      "Filter `p.payment_status = 'Paid'` in WHERE, group by `c.country`, and filter the summed revenue in `HAVING`.",
      "SELECT c.country, COUNT(DISTINCT c.customer_id) AS customer_count, ROUND(SUM(p.amount), 2) AS paid_revenue FROM Customers c JOIN Orders o ON c.customer_id = o.customer_id JOIN Payments p ON o.order_id = p.order_id WHERE p.payment_status = 'Paid' GROUP BY c.country HAVING SUM(p.amount) > 15000 ORDER BY paid_revenue DESC;",
    ],
    explanation:
      'WHERE filters individual payment rows before aggregation, whereas HAVING filters grouped country totals afterward. `COUNT(DISTINCT c.customer_id)` prevents counting repeat buyers multiple times.',
  },
  {
    id: 'ch-14',
    moduleId: 'mod-2',
    moduleNumber: 2,
    moduleTitle: 'SQL Aggregations',
    lessonId: 'm2-l2',
    title: 'Channel Completion & Cancellation Rates (CASE WHEN)',
    difficulty: 'Intermediate',
    database: 'SalesDB',
    relevantTables: ['Orders'],
    concepts: ['CASE WHEN', 'GROUP BY', 'HAVING', 'ROUND'],
    businessContext:
      'Operations wants to compare fulfillment health across every sales channel with at least 20 orders.',
    problemStatement:
      "For sales channels with `COUNT(*) >= 20`, return `sales_channel`, `total_orders`, `completed_orders` (`status = 'Completed'`), `cancelled_orders` (`status = 'Cancelled'`), and `completion_rate_pct` (`ROUND(100.0 * completed_orders / total_orders, 1)`). Order by `completion_rate_pct` DESC.",
    expectedOutputDescription:
      'Columns: sales_channel, total_orders, completed_orders, cancelled_orders, completion_rate_pct.',
    requireOrder: true,
    starterSql: `SELECT\n  sales_channel,\n  COUNT(*) AS total_orders,\n  SUM(CASE WHEN status = 'Completed' THEN 1 ELSE 0 END) AS completed_orders\nFROM Orders\n`,
    solutionSql: `SELECT
  sales_channel,
  COUNT(*) AS total_orders,
  SUM(CASE WHEN status = 'Completed' THEN 1 ELSE 0 END) AS completed_orders,
  SUM(CASE WHEN status = 'Cancelled' THEN 1 ELSE 0 END) AS cancelled_orders,
  ROUND(100.0 * SUM(CASE WHEN status = 'Completed' THEN 1 ELSE 0 END) / COUNT(*), 1) AS completion_rate_pct
FROM Orders
GROUP BY sales_channel
HAVING COUNT(*) >= 20
ORDER BY completion_rate_pct DESC;`,
    hints: [
      'Wrap conditional counts inside `SUM(CASE WHEN status = ... THEN 1 ELSE 0 END)`.',
      'Multiply numerator by `100.0` before dividing by `COUNT(*)` to avoid SQLite integer truncation.',
      "SELECT sales_channel, COUNT(*) AS total_orders, SUM(CASE WHEN status = 'Completed' THEN 1 ELSE 0 END) AS completed_orders, SUM(CASE WHEN status = 'Cancelled' THEN 1 ELSE 0 END) AS cancelled_orders, ROUND(100.0 * SUM(CASE WHEN status = 'Completed' THEN 1 ELSE 0 END) / COUNT(*), 1) AS completion_rate_pct FROM Orders GROUP BY sales_channel HAVING COUNT(*) >= 20 ORDER BY completion_rate_pct DESC;",
    ],
    explanation:
      'Conditional aggregation (`SUM(CASE WHEN ... THEN 1 ELSE 0 END)`) calculates multiple filtered KPIs in a single table scan. SQLite also supports `COUNT(*) FILTER (WHERE status = \'Completed\')` as an equivalent alternative.',
  },
  {
    id: 'ch-5',
    moduleId: 'mod-3',
    moduleNumber: 3,
    moduleTitle: 'SQL JOINs',
    lessonId: 'm3-l1',
    title: 'Customers Without Any Orders (LEFT JOIN / Anti-Join)',
    difficulty: 'Intermediate',
    database: 'SalesDB',
    relevantTables: ['Customers', 'Orders'],
    concepts: ['LEFT JOIN', 'IS NULL', 'NOT EXISTS'],
    businessContext: 'Lifecycle marketing wants to re-engage registered customers who have never placed an order.',
    problemStatement:
      'Find `customer_id`, `full_name`, `segment`, and `signup_date` for customers who have zero rows in `Orders`. Sort by `customer_id` ascending.',
    expectedOutputDescription: 'Columns: customer_id, full_name, segment, signup_date.',
    requireOrder: true,
    starterSql: `SELECT c.customer_id, c.full_name, c.segment, c.signup_date\nFROM Customers c\n`,
    solutionSql: `SELECT c.customer_id, c.full_name, c.segment, c.signup_date
FROM Customers c
LEFT JOIN Orders o ON c.customer_id = o.customer_id
WHERE o.order_id IS NULL
ORDER BY c.customer_id ASC;`,
    hints: [
      'An INNER JOIN drops customers without orders; use LEFT JOIN or NOT EXISTS instead.',
      'LEFT JOIN `Orders o` on `customer_id` and keep rows where `o.order_id IS NULL`.',
      'SELECT c.customer_id, c.full_name, c.segment, c.signup_date FROM Customers c LEFT JOIN Orders o ON c.customer_id = o.customer_id WHERE o.order_id IS NULL ORDER BY c.customer_id ASC;',
    ],
    explanation:
      'Both `LEFT JOIN Orders ... WHERE o.order_id IS NULL` and `WHERE NOT EXISTS (SELECT 1 FROM Orders o WHERE o.customer_id = c.customer_id)` are idiomatic anti-joins and produce identical verified results.',
  },
  {
    id: 'ch-6',
    moduleId: 'mod-3',
    moduleNumber: 3,
    moduleTitle: 'SQL JOINs',
    lessonId: 'm3-l2',
    title: 'Department Headcount & Direct Reports (Self JOIN)',
    difficulty: 'Intermediate',
    database: 'HRDB',
    relevantTables: ['Employees'],
    concepts: ['Self JOIN', 'GROUP BY', 'HAVING'],
    businessContext: 'HR wants to review manager span-of-control across the organization.',
    problemStatement:
      'List `manager_name` (`m.full_name`) and `direct_reports` (count of active employees reporting directly to them) for managers with at least 3 active direct reports. Sort by `direct_reports` descending, then `manager_name` ascending.',
    expectedOutputDescription: 'Columns: manager_name, direct_reports.',
    requireOrder: true,
    starterSql: `SELECT\n  m.full_name AS manager_name,\n  COUNT(e.employee_id) AS direct_reports\nFROM Employees e\nJOIN Employees m ON `,
    solutionSql: `SELECT
  m.full_name AS manager_name,
  COUNT(e.employee_id) AS direct_reports
FROM Employees e
JOIN Employees m ON e.manager_id = m.employee_id
WHERE e.employment_status = 'Active'
GROUP BY m.employee_id, m.full_name
HAVING COUNT(e.employee_id) >= 3
ORDER BY direct_reports DESC, manager_name ASC;`,
    hints: [
      'Alias Employees twice: `e` for the subordinate and `m` for the manager (`e.manager_id = m.employee_id`).',
      "Filter `e.employment_status = 'Active'`, group by manager, and apply `HAVING COUNT(e.employee_id) >= 3`.",
      "SELECT m.full_name AS manager_name, COUNT(e.employee_id) AS direct_reports FROM Employees e JOIN Employees m ON e.manager_id = m.employee_id WHERE e.employment_status = 'Active' GROUP BY m.employee_id, m.full_name HAVING COUNT(e.employee_id) >= 3 ORDER BY direct_reports DESC, manager_name ASC;",
    ],
    explanation:
      'A Self JOIN joins `Employees` to itself using two distinct aliases (`e` for reports, `m` for managers) so hierarchical reporting lines can be aggregated cleanly.',
  },
  {
    id: 'ch-15',
    moduleId: 'mod-4',
    moduleNumber: 4,
    moduleTitle: 'Subqueries and CTEs',
    lessonId: 'm4-l1',
    title: 'High-LTV Prospects Never Converted (NOT EXISTS)',
    difficulty: 'Intermediate',
    database: 'MarketingDB',
    relevantTables: ['Customers', 'Conversions', 'Channels'],
    concepts: ['Subqueries', 'NOT EXISTS', 'JOIN'],
    businessContext:
      'Demand Gen discovered that some High-LTV prospect accounts have never recorded a single marketing conversion.',
    problemStatement:
      "Using `NOT EXISTS` (or an equivalent anti-join), return `customer_id`, `full_name`, `country`, and `channel_name` for `ltv_tier = 'High'` customers who have zero rows in `Conversions`. Order by `customer_id` ASC.",
    expectedOutputDescription: 'Columns: customer_id, full_name, country, channel_name.',
    requireOrder: true,
    starterSql: `SELECT\n  c.customer_id,\n  c.full_name,\n  c.country,\n  ch.channel_name\nFROM Customers c\nJOIN Channels ch ON c.acquisition_channel_id = ch.channel_id\nWHERE c.ltv_tier = 'High'\n  AND NOT EXISTS (\n    \n  )\nORDER BY c.customer_id ASC;`,
    solutionSql: `SELECT
  c.customer_id,
  c.full_name,
  c.country,
  ch.channel_name
FROM Customers c
JOIN Channels ch ON c.acquisition_channel_id = ch.channel_id
WHERE c.ltv_tier = 'High'
  AND NOT EXISTS (
    SELECT 1
    FROM Conversions cv
    WHERE cv.customer_id = c.customer_id
  )
ORDER BY c.customer_id ASC;`,
    hints: [
      'Correlate the subquery inside `NOT EXISTS` using `cv.customer_id = c.customer_id`.',
      "Filter `c.ltv_tier = 'High'` and join `Channels` to display `channel_name`.",
      "SELECT c.customer_id, c.full_name, c.country, ch.channel_name FROM Customers c JOIN Channels ch ON c.acquisition_channel_id = ch.channel_id WHERE c.ltv_tier = 'High' AND NOT EXISTS (SELECT 1 FROM Conversions cv WHERE cv.customer_id = c.customer_id) ORDER BY c.customer_id ASC;",
    ],
    explanation:
      '`NOT EXISTS` safely handles nullable foreign keys and short-circuits on the first matching row. Writing `LEFT JOIN Conversions cv ON ... WHERE cv.conversion_id IS NULL` yields the exact same output and is also accepted.',
  },
  {
    id: 'ch-7',
    moduleId: 'mod-4',
    moduleNumber: 4,
    moduleTitle: 'Subqueries and CTEs',
    lessonId: 'm4-l2',
    title: 'Campaign ROAS Without Fan-Out Duplication (CTEs)',
    difficulty: 'Intermediate',
    database: 'MarketingDB',
    relevantTables: ['Campaigns', 'AdSpend', 'Conversions'],
    concepts: ['CTE', 'Multiple CTEs', 'COALESCE', 'NULLIF'],
    businessContext: 'Performance Marketing needs an accurate Return on Ad Spend report per campaign.',
    problemStatement:
      'Using separate CTEs for AdSpend and Conversions, return `campaign_name`, `total_spend` (rounded 2 decimals), `total_revenue` (rounded 2 decimals), and `roas` (`total_revenue / total_spend` rounded to 2 decimals). Sort by `roas` descending.',
    expectedOutputDescription: 'Columns: campaign_name, total_spend, total_revenue, roas.',
    requireOrder: true,
    starterSql: `WITH SpendCTE AS (\n  SELECT campaign_id, SUM(spend_amount) AS total_spend\n  FROM AdSpend\n  GROUP BY campaign_id\n)\n`,
    solutionSql: `WITH SpendCTE AS (
  SELECT campaign_id, ROUND(SUM(spend_amount), 2) AS total_spend
  FROM AdSpend
  GROUP BY campaign_id
),
RevCTE AS (
  SELECT campaign_id, ROUND(SUM(revenue_generated), 2) AS total_revenue
  FROM Conversions
  GROUP BY campaign_id
)
SELECT
  c.campaign_name,
  COALESCE(s.total_spend, 0) AS total_spend,
  COALESCE(r.total_revenue, 0) AS total_revenue,
  ROUND(COALESCE(r.total_revenue, 0) / NULLIF(s.total_spend, 0), 2) AS roas
FROM Campaigns c
LEFT JOIN SpendCTE s ON c.campaign_id = s.campaign_id
LEFT JOIN RevCTE r ON c.campaign_id = r.campaign_id
ORDER BY roas DESC;`,
    hints: [
      'Never join AdSpend and Conversions directly before aggregating, or each spend row multiplies every conversion row.',
      'Create two CTEs grouped by `campaign_id`, then LEFT JOIN both to `Campaigns`.',
      'WITH SpendCTE AS (SELECT campaign_id, ROUND(SUM(spend_amount), 2) AS total_spend FROM AdSpend GROUP BY campaign_id), RevCTE AS (SELECT campaign_id, ROUND(SUM(revenue_generated), 2) AS total_revenue FROM Conversions GROUP BY campaign_id) SELECT c.campaign_name, COALESCE(s.total_spend, 0) AS total_spend, COALESCE(r.total_revenue, 0) AS total_revenue, ROUND(COALESCE(r.total_revenue, 0) / NULLIF(s.total_spend, 0), 2) AS roas FROM Campaigns c LEFT JOIN SpendCTE s ON c.campaign_id = s.campaign_id LEFT JOIN RevCTE r ON c.campaign_id = r.campaign_id ORDER BY roas DESC;',
    ],
    explanation:
      'Aggregating `AdSpend` and `Conversions` separately to the `campaign_id` grain before joining avoids the classic many-to-many fan-out multiplication bug. Derived-table subqueries achieve the same protection.',
  },
  {
    id: 'ch-16',
    moduleId: 'mod-4',
    moduleNumber: 4,
    moduleTitle: 'Subqueries and CTEs',
    lessonId: 'm4-l2',
    title: 'Cross-Department Roster Combination (UNION ALL)',
    difficulty: 'Intermediate',
    database: 'HRDB',
    relevantTables: ['Employees', 'Departments'],
    concepts: ['UNION ALL', 'JOIN', 'ORDER BY'],
    businessContext:
      'Leadership is forming a joint AI Taskforce pairing active Data & Analytics staff with active Product Management staff.',
    problemStatement:
      "Combine two query sets with `UNION ALL`: (1) `Active` employees in `'Data & Analytics'` labeled `'Analytics Core'` as `taskforce_track`, and (2) `Active` employees in `'Product Management'` labeled `'Product Partner'` as `taskforce_track`. Return `taskforce_track`, `full_name`, and `hire_date`, sorted by `taskforce_track` ASC, `full_name` ASC.",
    expectedOutputDescription: 'Columns: taskforce_track, full_name, hire_date.',
    requireOrder: true,
    starterSql: `SELECT\n  'Analytics Core' AS taskforce_track,\n  e.full_name,\n  e.hire_date\nFROM Employees e\nJOIN Departments d ON e.department_id = d.department_id\nWHERE `,
    solutionSql: `SELECT
  'Analytics Core' AS taskforce_track,
  e.full_name,
  e.hire_date
FROM Employees e
JOIN Departments d ON e.department_id = d.department_id
WHERE d.department_name = 'Data & Analytics'
  AND e.employment_status = 'Active'
UNION ALL
SELECT
  'Product Partner' AS taskforce_track,
  e.full_name,
  e.hire_date
FROM Employees e
JOIN Departments d ON e.department_id = d.department_id
WHERE d.department_name = 'Product Management'
  AND e.employment_status = 'Active'
ORDER BY taskforce_track ASC, full_name ASC;`,
    hints: [
      'Both SELECT statements inside UNION ALL must expose the exact same column count and compatible types.',
      "Put the final `ORDER BY taskforce_track ASC, full_name ASC` once at the very end after the second SELECT.",
      "SELECT 'Analytics Core' AS taskforce_track, e.full_name, e.hire_date FROM Employees e JOIN Departments d ON e.department_id = d.department_id WHERE d.department_name = 'Data & Analytics' AND e.employment_status = 'Active' UNION ALL SELECT 'Product Partner' AS taskforce_track, e.full_name, e.hire_date FROM Employees e JOIN Departments d ON e.department_id = d.department_id WHERE d.department_name = 'Product Management' AND e.employment_status = 'Active' ORDER BY taskforce_track ASC, full_name ASC;",
    ],
    explanation:
      '`UNION ALL` stacks non-overlapping result sets without spending extra CPU on deduplication. A single query using `CASE WHEN` on `d.department_name IN (\'Data & Analytics\', \'Product Management\')` produces the exact same rows and is equally valid.',
  },
  {
    id: 'ch-8',
    moduleId: 'mod-5',
    moduleNumber: 5,
    moduleTitle: 'Window Functions',
    lessonId: 'm5-l1',
    title: 'Top 2 Earners Per Department (Window Ranking)',
    difficulty: 'Advanced',
    database: 'HRDB',
    relevantTables: ['Employees', 'Departments', 'Salaries'],
    concepts: ['CTE', 'ROW_NUMBER', 'DENSE_RANK', 'PARTITION BY'],
    businessContext: 'Compensation planning wants to see the top 2 current base salaries inside every department.',
    problemStatement:
      'First determine each Active employee’s latest `base_salary` (by `effective_date DESC`). Then return `department_name`, `full_name`, `base_salary`, and `dept_rank` (using `DENSE_RANK()`) for employees with `dept_rank <= 2`. Order by `department_name` ASC, `dept_rank` ASC, `full_name` ASC.',
    expectedOutputDescription: 'Columns: department_name, full_name, base_salary, dept_rank.',
    requireOrder: true,
    starterSql: `WITH LatestSal AS (\n  SELECT employee_id, base_salary,\n    ROW_NUMBER() OVER (PARTITION BY employee_id ORDER BY effective_date DESC) AS rn\n  FROM Salaries\n)\n`,
    solutionSql: `WITH LatestSal AS (
  SELECT
    employee_id,
    base_salary,
    ROW_NUMBER() OVER (PARTITION BY employee_id ORDER BY effective_date DESC) AS rn
  FROM Salaries
),
Ranked AS (
  SELECT
    d.department_name,
    e.full_name,
    ls.base_salary,
    DENSE_RANK() OVER (PARTITION BY d.department_name ORDER BY ls.base_salary DESC) AS dept_rank
  FROM Employees e
  JOIN Departments d ON e.department_id = d.department_id
  JOIN LatestSal ls ON e.employee_id = ls.employee_id AND ls.rn = 1
  WHERE e.employment_status = 'Active'
)
SELECT department_name, full_name, base_salary, dept_rank
FROM Ranked
WHERE dept_rank <= 2
ORDER BY department_name ASC, dept_rank ASC, full_name ASC;`,
    hints: [
      'Use two CTEs: one to isolate each employee’s latest salary (`rn = 1`), and one to rank salaries partitioned by department.',
      'Apply `DENSE_RANK() OVER (PARTITION BY d.department_name ORDER BY ls.base_salary DESC)` in the second CTE, then filter `WHERE dept_rank <= 2` outside.',
      "WITH LatestSal AS (SELECT employee_id, base_salary, ROW_NUMBER() OVER (PARTITION BY employee_id ORDER BY effective_date DESC) AS rn FROM Salaries), Ranked AS (SELECT d.department_name, e.full_name, ls.base_salary, DENSE_RANK() OVER (PARTITION BY d.department_name ORDER BY ls.base_salary DESC) AS dept_rank FROM Employees e JOIN Departments d ON e.department_id = d.department_id JOIN LatestSal ls ON e.employee_id = ls.employee_id AND ls.rn = 1 WHERE e.employment_status = 'Active') SELECT department_name, full_name, base_salary, dept_rank FROM Ranked WHERE dept_rank <= 2 ORDER BY department_name ASC, dept_rank ASC, full_name ASC;",
    ],
    explanation:
      'Window functions execute after `WHERE` and `GROUP BY`, so ranking must be computed inside a CTE or subquery before filtering `WHERE dept_rank <= 2`.',
  },
  {
    id: 'ch-9',
    moduleId: 'mod-5',
    moduleNumber: 5,
    moduleTitle: 'Window Functions',
    lessonId: 'm5-l2',
    title: 'Monthly Paid Revenue & Cumulative Running Total',
    difficulty: 'Advanced',
    database: 'SalesDB',
    relevantTables: ['Payments'],
    concepts: ['strftime', 'CTE', 'SUM OVER', 'LAG'],
    businessContext: 'The CFO asks for a monthly revenue trajectory showing cumulative YTD/all-time progress and prior-month comparison.',
    problemStatement:
      "For `Paid` payments, aggregate monthly `revenue` by `year_month` (`strftime('%Y-%m', payment_date)`), then add `prev_month_revenue` (`LAG`) and `running_total` (`SUM(revenue) OVER (ORDER BY year_month)`), all rounded to 2 decimals. Order by `year_month` ASC.",
    expectedOutputDescription: 'Columns: year_month, revenue, prev_month_revenue, running_total.',
    requireOrder: true,
    starterSql: `WITH Monthly AS (\n  SELECT strftime('%Y-%m', payment_date) AS year_month, ROUND(SUM(amount), 2) AS revenue\n  FROM Payments\n  WHERE payment_status = 'Paid'\n  GROUP BY strftime('%Y-%m', payment_date)\n)\n`,
    solutionSql: `WITH Monthly AS (
  SELECT
    strftime('%Y-%m', payment_date) AS year_month,
    ROUND(SUM(amount), 2) AS revenue
  FROM Payments
  WHERE payment_status = 'Paid'
  GROUP BY strftime('%Y-%m', payment_date)
)
SELECT
  year_month,
  revenue,
  LAG(revenue) OVER (ORDER BY year_month) AS prev_month_revenue,
  ROUND(SUM(revenue) OVER (ORDER BY year_month ROWS BETWEEN UNBOUNDED PRECEDING AND CURRENT ROW), 2) AS running_total
FROM Monthly
ORDER BY year_month ASC;`,
    hints: [
      'Aggregate monthly sums in a CTE first so window functions operate on one row per month.',
      'Use `LAG(revenue) OVER (ORDER BY year_month)` and `SUM(revenue) OVER (ORDER BY year_month ROWS BETWEEN UNBOUNDED PRECEDING AND CURRENT ROW)`.',
      "WITH Monthly AS (SELECT strftime('%Y-%m', payment_date) AS year_month, ROUND(SUM(amount), 2) AS revenue FROM Payments WHERE payment_status = 'Paid' GROUP BY strftime('%Y-%m', payment_date)) SELECT year_month, revenue, LAG(revenue) OVER (ORDER BY year_month) AS prev_month_revenue, ROUND(SUM(revenue) OVER (ORDER BY year_month ROWS BETWEEN UNBOUNDED PRECEDING AND CURRENT ROW), 2) AS running_total FROM Monthly ORDER BY year_month ASC;",
    ],
    explanation:
      'Aggregating to one row per `year_month` first makes `LAG` and `SUM() OVER (ORDER BY year_month)` operate cleanly over the monthly time series.',
  },
  {
    id: 'ch-10',
    moduleId: 'mod-5',
    moduleNumber: 5,
    moduleTitle: 'Window Functions',
    lessonId: 'm5-l2',
    title: 'Interview: Salary Raise Percentage Using LAG',
    difficulty: 'Interview',
    database: 'HRDB',
    relevantTables: ['Employees', 'Salaries'],
    concepts: ['LAG', 'PARTITION BY', 'Window Functions'],
    businessContext: 'In a People Analytics interview, you are asked to quantify salary progression for employees who received raises.',
    problemStatement:
      'For employees with more than one salary record, compute their `prev_salary` using `LAG(base_salary) OVER (PARTITION BY s.employee_id ORDER BY s.effective_date)` and calculate `raise_pct` (`ROUND(100.0 * (base_salary - prev_salary) / prev_salary, 2)`). Return `full_name`, `effective_date`, `prev_salary`, `base_salary`, and `raise_pct` where `prev_salary IS NOT NULL`. Order by `raise_pct` DESC, `full_name` ASC.',
    expectedOutputDescription: 'Columns: full_name, effective_date, prev_salary, base_salary, raise_pct.',
    requireOrder: true,
    starterSql: `WITH SalHist AS (\n  SELECT\n    e.full_name,\n    s.effective_date,\n    s.base_salary,\n    LAG(s.base_salary) OVER (PARTITION BY s.employee_id ORDER BY s.effective_date) AS prev_salary\n  FROM Salaries s\n  JOIN Employees e ON s.employee_id = e.employee_id\n)\n`,
    solutionSql: `WITH SalHist AS (
  SELECT
    e.full_name,
    s.effective_date,
    s.base_salary,
    LAG(s.base_salary) OVER (PARTITION BY s.employee_id ORDER BY s.effective_date) AS prev_salary
  FROM Salaries s
  JOIN Employees e ON s.employee_id = e.employee_id
)
SELECT
  full_name,
  effective_date,
  prev_salary,
  base_salary,
  ROUND(100.0 * (base_salary - prev_salary) / prev_salary, 2) AS raise_pct
FROM SalHist
WHERE prev_salary IS NOT NULL
ORDER BY raise_pct DESC, full_name ASC;`,
    hints: [
      'Remember you cannot filter on a window function directly in WHERE—compute LAG inside a CTE first.',
      'In the outer query, keep `WHERE prev_salary IS NOT NULL` and use `100.0 * ...` to avoid integer division.',
      'WITH SalHist AS (SELECT e.full_name, s.effective_date, s.base_salary, LAG(s.base_salary) OVER (PARTITION BY s.employee_id ORDER BY s.effective_date) AS prev_salary FROM Salaries s JOIN Employees e ON s.employee_id = e.employee_id) SELECT full_name, effective_date, prev_salary, base_salary, ROUND(100.0 * (base_salary - prev_salary) / prev_salary, 2) AS raise_pct FROM SalHist WHERE prev_salary IS NOT NULL ORDER BY raise_pct DESC, full_name ASC;',
    ],
    explanation:
      'Partitioning `LAG` by `employee_id` ordered by `effective_date` keeps each employee’s compensation timeline isolated before computing percentage raise changes.',
  },
  {
    id: 'ch-11',
    moduleId: 'mod-6',
    moduleNumber: 6,
    moduleTitle: 'Analytical SQL',
    lessonId: 'm6-l1',
    title: 'Customer Segment Revenue Share (%)',
    difficulty: 'Interview',
    database: 'SalesDB',
    relevantTables: ['Customers', 'Orders', 'Payments'],
    concepts: ['CTE', 'SUM OVER ()', 'Revenue share'],
    businessContext: 'Executive stakeholders want to know what percentage of total paid revenue comes from Enterprise, SMB, and Consumer segments.',
    problemStatement:
      'For `Paid` payments, return `segment`, `segment_revenue` (rounded 2 decimals), and `revenue_share_pct` (`ROUND(100.0 * segment_revenue / SUM(segment_revenue) OVER (), 2)`). Order by `segment_revenue` DESC.',
    expectedOutputDescription: 'Columns: segment, segment_revenue, revenue_share_pct.',
    requireOrder: true,
    starterSql: `WITH SegRev AS (\n  SELECT c.segment, ROUND(SUM(p.amount), 2) AS segment_revenue\n  FROM Customers c\n`,
    solutionSql: `WITH SegRev AS (
  SELECT
    c.segment,
    ROUND(SUM(p.amount), 2) AS segment_revenue
  FROM Customers c
  JOIN Orders o ON c.customer_id = o.customer_id
  JOIN Payments p ON o.order_id = p.order_id
  WHERE p.payment_status = 'Paid'
  GROUP BY c.segment
)
SELECT
  segment,
  segment_revenue,
  ROUND(100.0 * segment_revenue / SUM(segment_revenue) OVER (), 2) AS revenue_share_pct
FROM SegRev
ORDER BY segment_revenue DESC;`,
    hints: [
      'Compute segment totals in a CTE, then use an empty window `OVER ()` to get the grand total across all segments.',
      'Divide `100.0 * segment_revenue` by `SUM(segment_revenue) OVER ()`.',
      "WITH SegRev AS (SELECT c.segment, ROUND(SUM(p.amount), 2) AS segment_revenue FROM Customers c JOIN Orders o ON c.customer_id = o.customer_id JOIN Payments p ON o.order_id = p.order_id WHERE p.payment_status = 'Paid' GROUP BY c.segment) SELECT segment, segment_revenue, ROUND(100.0 * segment_revenue / SUM(segment_revenue) OVER (), 2) AS revenue_share_pct FROM SegRev ORDER BY segment_revenue DESC;",
    ],
    explanation:
      'Using `SUM(segment_revenue) OVER ()` avoids joining back to a separate grand-total scalar subquery, though a scalar subquery yields the exact same percentage share and is also accepted.',
  },
  {
    id: 'ch-17',
    moduleId: 'mod-6',
    moduleNumber: 6,
    moduleTitle: 'Analytical SQL',
    lessonId: 'm6-l1',
    title: 'Customer Retention Tiers & Average Lifetime Value',
    difficulty: 'Advanced',
    database: 'SalesDB',
    relevantTables: ['Customers', 'Orders', 'Payments'],
    concepts: ['Customer segmentation', 'CASE WHEN', 'LEFT JOIN', 'CTE'],
    businessContext:
      'Retention Marketing wants to segment all 40 registered customers by repeat purchase depth and compare average settled spend.',
    problemStatement:
      "Using `LEFT JOIN` from `Customers` to `Orders` and `Payments`, compute each customer's distinct `order_count` and settled `lifetime_spend` (`payment_status = 'Paid'`). Group customers into `retention_tier`: `'Loyal (4+ Orders)'`, `'Repeat (2-3 Orders)'`, `'One-Time Buyer'` (`order_count = 1`), or `'No Orders'`. Return `retention_tier`, `customer_count`, and `avg_ltv` (`ROUND(AVG(lifetime_spend), 2)`), ordered by `avg_ltv` DESC.",
    expectedOutputDescription: 'Columns: retention_tier, customer_count, avg_ltv.',
    requireOrder: true,
    starterSql: `WITH CustomerMetrics AS (\n  SELECT\n    c.customer_id,\n    COUNT(DISTINCT o.order_id) AS order_count,\n    ROUND(COALESCE(SUM(CASE WHEN p.payment_status = 'Paid' THEN p.amount ELSE 0 END), 0), 2) AS lifetime_spend\n  FROM Customers c\n  LEFT JOIN Orders o ON c.customer_id = o.customer_id\n  LEFT JOIN Payments p ON o.order_id = p.order_id\n  GROUP BY c.customer_id\n)\n`,
    solutionSql: `WITH CustomerMetrics AS (
  SELECT
    c.customer_id,
    COUNT(DISTINCT o.order_id) AS order_count,
    ROUND(COALESCE(SUM(CASE WHEN p.payment_status = 'Paid' THEN p.amount ELSE 0 END), 0), 2) AS lifetime_spend
  FROM Customers c
  LEFT JOIN Orders o ON c.customer_id = o.customer_id
  LEFT JOIN Payments p ON o.order_id = p.order_id
  GROUP BY c.customer_id
)
SELECT
  CASE
    WHEN order_count >= 4 THEN 'Loyal (4+ Orders)'
    WHEN order_count BETWEEN 2 AND 3 THEN 'Repeat (2-3 Orders)'
    WHEN order_count = 1 THEN 'One-Time Buyer'
    ELSE 'No Orders'
  END AS retention_tier,
  COUNT(*) AS customer_count,
  ROUND(AVG(lifetime_spend), 2) AS avg_ltv
FROM CustomerMetrics
GROUP BY retention_tier
ORDER BY avg_ltv DESC;`,
    hints: [
      'Start from `Customers` with `LEFT JOIN` so zero-order customers are included in the cohort denominator.',
      'Use `COUNT(DISTINCT o.order_id)` and conditional `SUM(CASE WHEN p.payment_status = \'Paid\' THEN p.amount ELSE 0 END)` inside the CTE.',
      "WITH CustomerMetrics AS (SELECT c.customer_id, COUNT(DISTINCT o.order_id) AS order_count, ROUND(COALESCE(SUM(CASE WHEN p.payment_status = 'Paid' THEN p.amount ELSE 0 END), 0), 2) AS lifetime_spend FROM Customers c LEFT JOIN Orders o ON c.customer_id = o.customer_id LEFT JOIN Payments p ON o.order_id = p.order_id GROUP BY c.customer_id) SELECT CASE WHEN order_count >= 4 THEN 'Loyal (4+ Orders)' WHEN order_count BETWEEN 2 AND 3 THEN 'Repeat (2-3 Orders)' WHEN order_count = 1 THEN 'One-Time Buyer' ELSE 'No Orders' END AS retention_tier, COUNT(*) AS customer_count, ROUND(AVG(lifetime_spend), 2) AS avg_ltv FROM CustomerMetrics GROUP BY retention_tier ORDER BY avg_ltv DESC;",
    ],
    explanation:
      'Preserving zero-order customers via `LEFT JOIN` ensures your `No Orders` bucket is measured accurately rather than silently dropped by an `INNER JOIN` or `WHERE p.payment_status = \'Paid\'` filter.',
  },
  {
    id: 'ch-12',
    moduleId: 'mod-6',
    moduleNumber: 6,
    moduleTitle: 'Analytical SQL',
    lessonId: 'm6-l2',
    title: 'Product Gross Margin Ranking',
    difficulty: 'Intermediate',
    database: 'SalesDB',
    relevantTables: ['Products', 'Categories', 'OrderDetails', 'Orders'],
    concepts: ['JOIN', 'SUM', 'Margin Analysis', 'ORDER BY'],
    businessContext: 'Category managers want to identify which products generate the highest absolute gross profit on completed or shipped orders.',
    problemStatement:
      "For orders with `status IN ('Completed', 'Shipped')`, return `product_name`, `category_name`, `units_sold`, and `gross_profit` (`ROUND(SUM(od.quantity * (od.unit_price - p.cost_price)), 2)`). Return the top 10 products ordered by `gross_profit` DESC.",
    expectedOutputDescription: 'Columns: product_name, category_name, units_sold, gross_profit (top 10 rows).',
    requireOrder: true,
    starterSql: `SELECT\n  p.product_name,\n  cat.category_name,\n  SUM(od.quantity) AS units_sold,\n  ROUND(SUM(od.quantity * (od.unit_price - p.cost_price)), 2) AS gross_profit\nFROM OrderDetails od\n`,
    solutionSql: `SELECT
  p.product_name,
  cat.category_name,
  SUM(od.quantity) AS units_sold,
  ROUND(SUM(od.quantity * (od.unit_price - p.cost_price)), 2) AS gross_profit
FROM OrderDetails od
JOIN Orders o ON od.order_id = o.order_id
JOIN Products p ON od.product_id = p.product_id
JOIN Categories cat ON p.category_id = cat.category_id
WHERE o.status IN ('Completed', 'Shipped')
GROUP BY p.product_id, p.product_name, cat.category_name
ORDER BY gross_profit DESC
LIMIT 10;`,
    hints: [
      'Join OrderDetails to Orders, Products, and Categories.',
      "Filter `o.status IN ('Completed', 'Shipped')`, group by product, order by `gross_profit DESC`, and add `LIMIT 10`.",
      "SELECT p.product_name, cat.category_name, SUM(od.quantity) AS units_sold, ROUND(SUM(od.quantity * (od.unit_price - p.cost_price)), 2) AS gross_profit FROM OrderDetails od JOIN Orders o ON od.order_id = o.order_id JOIN Products p ON od.product_id = p.product_id JOIN Categories cat ON p.category_id = cat.category_id WHERE o.status IN ('Completed', 'Shipped') GROUP BY p.product_id, p.product_name, cat.category_name ORDER BY gross_profit DESC LIMIT 10;",
    ],
    explanation:
      'Gross margin multiplies `(od.unit_price - p.cost_price)` by `od.quantity` at the order-line level before summing, showing true profit contribution rather than raw revenue.',
  },
  {
    id: 'ch-18',
    moduleId: 'mod-6',
    moduleNumber: 6,
    moduleTitle: 'Analytical SQL',
    lessonId: 'm6-l2',
    title: 'Marketing Channel Efficiency: CTR, CPC & ROAS',
    difficulty: 'Advanced',
    database: 'MarketingDB',
    relevantTables: ['Channels', 'Campaigns', 'AdSpend', 'Conversions'],
    concepts: ['Marketing performance', 'Multiple CTEs', 'NULLIF', 'ROUND'],
    businessContext:
      'The VP of Growth wants to reallocate budget by comparing click-through rate (CTR), cost per click (CPC), and ROAS across all 5 channels.',
    problemStatement:
      'Aggregate AdSpend and Conversions at the `channel_id` grain in separate CTEs, then return `channel_name`, `ctr_pct` (`ROUND(100.0 * clicks / NULLIF(impr, 0), 2)`), `avg_cpc` (`ROUND(spend / NULLIF(clicks, 0), 2)`), and `roas` (`ROUND(rev / NULLIF(spend, 0), 2)`). Sort by `roas` DESC.',
    expectedOutputDescription: 'Columns: channel_name, ctr_pct, avg_cpc, roas.',
    requireOrder: true,
    starterSql: `WITH ChannelSpend AS (\n  SELECT c.channel_id, SUM(a.impressions) AS impr, SUM(a.clicks) AS clicks, SUM(a.spend_amount) AS spend\n  FROM Campaigns c\n  JOIN AdSpend a ON c.campaign_id = a.campaign_id\n  GROUP BY c.channel_id\n)\n`,
    solutionSql: `WITH ChannelSpend AS (
  SELECT
    c.channel_id,
    SUM(a.impressions) AS impr,
    SUM(a.clicks) AS clicks,
    SUM(a.spend_amount) AS spend
  FROM Campaigns c
  JOIN AdSpend a ON c.campaign_id = a.campaign_id
  GROUP BY c.channel_id
),
ChannelRev AS (
  SELECT
    c.channel_id,
    SUM(cv.revenue_generated) AS rev
  FROM Campaigns c
  JOIN Conversions cv ON c.campaign_id = cv.campaign_id
  GROUP BY c.channel_id
)
SELECT
  ch.channel_name,
  ROUND(100.0 * cs.clicks / NULLIF(cs.impr, 0), 2) AS ctr_pct,
  ROUND(cs.spend / NULLIF(cs.clicks, 0), 2) AS avg_cpc,
  ROUND(COALESCE(cr.rev, 0) / NULLIF(cs.spend, 0), 2) AS roas
FROM Channels ch
JOIN ChannelSpend cs ON ch.channel_id = cs.channel_id
LEFT JOIN ChannelRev cr ON ch.channel_id = cr.channel_id
ORDER BY roas DESC;`,
    hints: [
      'Aggregate AdSpend by `channel_id` in `ChannelSpend`, and Conversions by `channel_id` in `ChannelRev`.',
      'Always wrap denominators inside `NULLIF(..., 0)` so zero impressions, clicks, or spend never cause division errors.',
      'WITH ChannelSpend AS (SELECT c.channel_id, SUM(a.impressions) AS impr, SUM(a.clicks) AS clicks, SUM(a.spend_amount) AS spend FROM Campaigns c JOIN AdSpend a ON c.campaign_id = a.campaign_id GROUP BY c.channel_id), ChannelRev AS (SELECT c.channel_id, SUM(cv.revenue_generated) AS rev FROM Campaigns c JOIN Conversions cv ON c.campaign_id = cv.campaign_id GROUP BY c.channel_id) SELECT ch.channel_name, ROUND(100.0 * cs.clicks / NULLIF(cs.impr, 0), 2) AS ctr_pct, ROUND(cs.spend / NULLIF(cs.clicks, 0), 2) AS avg_cpc, ROUND(COALESCE(cr.rev, 0) / NULLIF(cs.spend, 0), 2) AS roas FROM Channels ch JOIN ChannelSpend cs ON ch.channel_id = cs.channel_id LEFT JOIN ChannelRev cr ON ch.channel_id = cr.channel_id ORDER BY roas DESC;',
    ],
    explanation:
      'Channel-level CTEs roll up weekly AdSpend and individual Conversions cleanly without cross-multiplying rows, enabling accurate multi-metric efficiency ratios.',
  },
  {
    id: 'ch-19',
    moduleId: 'mod-7',
    moduleNumber: 7,
    moduleTitle: 'Advanced SQL',
    lessonId: 'm7-l1',
    title: 'H1 2026 Order Summary via View & SARGable Date Filter',
    difficulty: 'Intermediate',
    database: 'SalesDB',
    relevantTables: ['vw_OrderSummary', 'Orders'],
    concepts: ['Views', 'Query optimisation', 'GROUP BY', 'WHERE'],
    businessContext:
      'Finance uses the pre-built `vw_OrderSummary` view for executive reporting and needs an index-friendly H1 2026 country breakdown.',
    problemStatement:
      "Query `vw_OrderSummary` using a SARGable date range (`order_date >= '2026-01-01' AND order_date < '2026-07-01'`) for orders with `status IN ('Completed', 'Shipped')`. Return `country`, `order_count`, and `total_order_value` (`ROUND(SUM(order_total), 2)`), ordered by `total_order_value` DESC.",
    expectedOutputDescription: 'Columns: country, order_count, total_order_value.',
    requireOrder: true,
    starterSql: `SELECT\n  country,\n  COUNT(*) AS order_count,\n  ROUND(SUM(order_total), 2) AS total_order_value\nFROM vw_OrderSummary\nWHERE `,
    solutionSql: `SELECT
  country,
  COUNT(*) AS order_count,
  ROUND(SUM(order_total), 2) AS total_order_value
FROM vw_OrderSummary
WHERE order_date >= '2026-01-01'
  AND order_date < '2026-07-01'
  AND status IN ('Completed', 'Shipped')
GROUP BY country
ORDER BY total_order_value DESC;`,
    hints: [
      'You can query `vw_OrderSummary` just like a regular table (`country`, `order_date`, `status`, `order_total`).',
      "Filter `order_date >= '2026-01-01' AND order_date < '2026-07-01'` instead of wrapping `order_date` in `strftime(...)` so `idx_orders_date` remains usable.",
      "SELECT country, COUNT(*) AS order_count, ROUND(SUM(order_total), 2) AS total_order_value FROM vw_OrderSummary WHERE order_date >= '2026-01-01' AND order_date < '2026-07-01' AND status IN ('Completed', 'Shipped') GROUP BY country ORDER BY total_order_value DESC;",
    ],
    explanation:
      'Views encapsulate repeatable joins and discount/shipping math, while SARGable date range comparisons (`>=` and `<`) allow the optimizer to leverage B-tree indexes like `idx_orders_date`. Querying the base tables directly with identical math is also accepted.',
  },
  {
    id: 'ch-20',
    moduleId: 'mod-7',
    moduleNumber: 7,
    moduleTitle: 'Advanced SQL',
    lessonId: 'm7-l2',
    title: 'Compensation Band Integrity Audit',
    difficulty: 'Advanced',
    database: 'HRDB',
    relevantTables: ['Employees', 'JobRoles', 'Salaries'],
    concepts: ['Data integrity', 'Database relationships', 'CTE', 'ROW_NUMBER'],
    businessContext:
      'Before locking annual payroll budgets, People Analytics runs a data-integrity audit checking whether any Active employee’s latest salary sits outside their JobRole band.',
    problemStatement:
      'Isolate each employee’s latest `base_salary` (by `effective_date DESC`) and join `Employees` to `JobRoles`. Return `full_name`, `role_title`, `base_salary`, `min_salary`, and `max_salary` for `Active` employees whose latest `base_salary` is strictly below `min_salary` OR strictly above `max_salary`. Order by `full_name` ASC.',
    expectedOutputDescription: 'Columns: full_name, role_title, base_salary, min_salary, max_salary.',
    requireOrder: true,
    starterSql: `WITH LatestSal AS (\n  SELECT\n    employee_id,\n    base_salary,\n    ROW_NUMBER() OVER (PARTITION BY employee_id ORDER BY effective_date DESC) AS rn\n  FROM Salaries\n)\n`,
    solutionSql: `WITH LatestSal AS (
  SELECT
    employee_id,
    base_salary,
    ROW_NUMBER() OVER (PARTITION BY employee_id ORDER BY effective_date DESC) AS rn
  FROM Salaries
)
SELECT
  e.full_name,
  j.role_title,
  ls.base_salary,
  j.min_salary,
  j.max_salary
FROM Employees e
JOIN JobRoles j ON e.role_id = j.role_id
JOIN LatestSal ls ON e.employee_id = ls.employee_id AND ls.rn = 1
WHERE e.employment_status = 'Active'
  AND (ls.base_salary < j.min_salary OR ls.base_salary > j.max_salary)
ORDER BY e.full_name ASC;`,
    hints: [
      'Isolate each employee’s latest salary using `ROW_NUMBER() OVER (PARTITION BY employee_id ORDER BY effective_date DESC)`.',
      'Join `Employees` to `JobRoles` and check `(ls.base_salary < j.min_salary OR ls.base_salary > j.max_salary)`.',
      "WITH LatestSal AS (SELECT employee_id, base_salary, ROW_NUMBER() OVER (PARTITION BY employee_id ORDER BY effective_date DESC) AS rn FROM Salaries) SELECT e.full_name, j.role_title, ls.base_salary, j.min_salary, j.max_salary FROM Employees e JOIN JobRoles j ON e.role_id = j.role_id JOIN LatestSal ls ON e.employee_id = ls.employee_id AND ls.rn = 1 WHERE e.employment_status = 'Active' AND (ls.base_salary < j.min_salary OR ls.base_salary > j.max_salary) ORDER BY e.full_name ASC;",
    ],
    explanation:
      'Data integrity audits validate business constraints across related tables (`Employees`, `JobRoles`, `Salaries`) using range predicates and latest-record deduplication.',
  },
  {
    id: 'ch-21',
    moduleId: 'mod-8',
    moduleNumber: 8,
    moduleTitle: 'Real-World Projects and Interviews',
    lessonId: 'm8-l1',
    title: 'Interview: Top 2 Revenue Products Per Category',
    difficulty: 'Interview',
    database: 'SalesDB',
    relevantTables: ['Categories', 'Products', 'OrderDetails', 'Orders'],
    concepts: ['Interview simulations', 'CTE', 'DENSE_RANK', 'PARTITION BY'],
    businessContext:
      'In a BI Analyst technical screen, leadership wants to spotlight the top 2 highest-revenue products inside every product category.',
    problemStatement:
      "For orders with `status IN ('Completed', 'Shipped')`, calculate `revenue` (`ROUND(SUM(od.quantity * od.unit_price), 2)`) per `category_name` and `product_name`. Rank products within each category using `DENSE_RANK() OVER (PARTITION BY category_name ORDER BY revenue DESC) AS rnk` and return rows where `rnk <= 2`. Sort by `category_name` ASC, `rnk` ASC, `product_name` ASC.",
    expectedOutputDescription: 'Columns: category_name, product_name, revenue, rnk.',
    requireOrder: true,
    starterSql: `WITH ProductRev AS (\n  SELECT\n    c.category_name,\n    p.product_name,\n    ROUND(SUM(od.quantity * od.unit_price), 2) AS revenue\n  FROM Products p\n`,
    solutionSql: `WITH ProductRev AS (
  SELECT
    c.category_name,
    p.product_name,
    ROUND(SUM(od.quantity * od.unit_price), 2) AS revenue
  FROM Products p
  JOIN Categories c ON p.category_id = c.category_id
  JOIN OrderDetails od ON p.product_id = od.product_id
  JOIN Orders o ON od.order_id = o.order_id
  WHERE o.status IN ('Completed', 'Shipped')
  GROUP BY c.category_name, p.product_name
),
Ranked AS (
  SELECT
    category_name,
    product_name,
    revenue,
    DENSE_RANK() OVER (PARTITION BY category_name ORDER BY revenue DESC) AS rnk
  FROM ProductRev
)
SELECT category_name, product_name, revenue, rnk
FROM Ranked
WHERE rnk <= 2
ORDER BY category_name ASC, rnk ASC, product_name ASC;`,
    hints: [
      'Aggregate revenue at the `(category_name, product_name)` grain in the first CTE.',
      'Compute `DENSE_RANK() OVER (PARTITION BY category_name ORDER BY revenue DESC)` in a second CTE, then filter `WHERE rnk <= 2`.',
      "WITH ProductRev AS (SELECT c.category_name, p.product_name, ROUND(SUM(od.quantity * od.unit_price), 2) AS revenue FROM Products p JOIN Categories c ON p.category_id = c.category_id JOIN OrderDetails od ON p.product_id = od.product_id JOIN Orders o ON od.order_id = o.order_id WHERE o.status IN ('Completed', 'Shipped') GROUP BY c.category_name, p.product_name), Ranked AS (SELECT category_name, product_name, revenue, DENSE_RANK() OVER (PARTITION BY category_name ORDER BY revenue DESC) AS rnk FROM ProductRev) SELECT category_name, product_name, revenue, rnk FROM Ranked WHERE rnk <= 2 ORDER BY category_name ASC, rnk ASC, product_name ASC;",
    ],
    explanation:
      'Top-N per group is one of the highest-frequency SQL interview patterns: aggregate to the entity grain first, apply a partitioned window rank second, and filter `rnk <= N` in an outer query.',
  },
];
