export type StudyBlockId = 'learn' | 'examples' | 'exercises' | 'challenge' | 'review';

export interface DailyStudyActivity {
  id: StudyBlockId;
  activity: string;
  minutes: number;
  guidance: string;
}

export interface StudyPlanTask {
  id: string;
  weekNumber: number;
  dayNumber: number;
  title: string;
  isWeeklyAssessment?: boolean;
  isMixedReview?: boolean;
  database: 'SalesDB' | 'HRDB' | 'MarketingDB';
  topics: string[];
  practicalFocus: string;
  exampleSql: string;
  linkedChallengeIds: string[];
  linkedProjectId?: string;
  linkedProjectStepIds?: string[];
  estimatedMinutes: number;
}

export interface StudyPlanWeek {
  weekNumber: number;
  title: string;
  subtitle: string;
  practicalSummary: string;
  tasks: StudyPlanTask[];
}

export const STUDY_PLAN_META = {
  title: '6-Week Job-Ready Data Analyst SQL Plan',
  goal: 'Become job-ready in SQL for a Data Analyst role.',
  duration: '6 weeks',
  schedule: '5 days per week, 60–90 minutes daily',
  approach: 'Minimal theory, maximum practical SQL exercises.',
  finalTarget:
    'Independently write SQL queries, analyse business data, solve real-world analytical problems and confidently handle SQL interviews.',
};

export const DAILY_STUDY_STRUCTURE: DailyStudyActivity[] = [
  {
    id: 'learn',
    activity: 'Learn the concept',
    minutes: 10,
    guidance: 'Skim syntax & business grain quickly—skip lengthy theory.',
  },
  {
    id: 'examples',
    activity: 'Follow practical examples',
    minutes: 15,
    guidance: 'Run live SQLite queries on SalesDB, HRDB, or MarketingDB.',
  },
  {
    id: 'exercises',
    activity: 'Solve SQL exercises',
    minutes: 30,
    guidance: 'Write queries from scratch from easy to harder edge cases.',
  },
  {
    id: 'challenge',
    activity: 'Business challenge',
    minutes: 15,
    guidance: 'Tackle an unguided or mixed-topic realistic business question.',
  },
  {
    id: 'review',
    activity: 'Review mistakes',
    minutes: 10,
    guidance: 'Inspect failed rows, NULL traps, and revisit weak concepts.',
  },
];

export const STUDY_LEARNING_RULES: string[] = [
  'Skip lengthy theoretical explanations.',
  'Focus on writing SQL rather than watching lessons.',
  'Every concept must have practical exercises.',
  'Start with easy questions and progress to difficult ones.',
  'Include mixed-topic exercises to test retention.',
  'Revisit weak topics automatically.',
  "Don't mark a topic mastered just because a lesson is completed.",
  'Include weekly assessments.',
  'Use realistic business datasets throughout.',
];

export const SIX_WEEK_STUDY_PLAN: StudyPlanWeek[] = [
  {
    weekNumber: 1,
    title: 'SQL Fundamentals (Fast Track)',
    subtitle: 'SELECT, filtering, sorting, NULLs, CASE WHEN, and string/date functions',
    practicalSummary: 'Retrieve, filter and clean customer, employee and sales data.',
    tasks: [
      {
        id: 'w1-d1',
        weekNumber: 1,
        dayNumber: 1,
        title: 'SELECT, FROM, WHERE & Multi-Condition Filtering',
        database: 'SalesDB',
        topics: ['SELECT', 'FROM', 'WHERE', 'AND / OR', 'IN', 'BETWEEN', 'LIKE'],
        practicalFocus:
          'Retrieve specific product and customer columns with IN, BETWEEN, LIKE, and parenthesized AND/OR rules.',
        exampleSql: `SELECT product_name, sku, unit_price, stock_qty\nFROM Products\nWHERE is_active = 1\n  AND unit_price BETWEEN 200 AND 1500\n  AND product_name LIKE '%Pro%'\nORDER BY unit_price DESC;`,
        linkedChallengeIds: ['ch-1'],
        estimatedMinutes: 75,
      },
      {
        id: 'w1-d2',
        weekNumber: 1,
        dayNumber: 2,
        title: 'DISTINCT, ORDER BY, LIMIT & NULL Handling',
        database: 'HRDB',
        topics: ['DISTINCT', 'ORDER BY', 'LIMIT', 'IS NULL'],
        practicalFocus:
          'Deduplicate geographic markets, preview top records safely with LIMIT, and audit missing ratings via IS NULL.',
        exampleSql: `SELECT employee_id, full_name, hire_date, performance_rating\nFROM Employees\nWHERE employment_status = 'Active'\n  AND performance_rating IS NULL\nORDER BY hire_date ASC\nLIMIT 10;`,
        linkedChallengeIds: ['ch-13', 'ch-2'],
        estimatedMinutes: 75,
      },
      {
        id: 'w1-d3',
        weekNumber: 1,
        dayNumber: 3,
        title: 'Basic CASE WHEN Data Categorization',
        database: 'SalesDB',
        topics: ['CASE WHEN', 'COALESCE', 'ORDER BY'],
        practicalFocus:
          'Bucket products into price tiers and classify orders by discount/fulfillment priority directly in SQL.',
        exampleSql: `SELECT\n  order_id,\n  order_date,\n  status,\n  CASE\n    WHEN discount_pct >= 10 THEN 'High Discount (10%+)'\n    WHEN discount_pct > 0 THEN 'Standard Promo'\n    ELSE 'Full Price'\n  END AS pricing_tier\nFROM Orders\nORDER BY order_date DESC\nLIMIT 15;`,
        linkedChallengeIds: ['ch-14'],
        estimatedMinutes: 75,
      },
      {
        id: 'w1-d4',
        weekNumber: 1,
        dayNumber: 4,
        title: 'Essential String & Date Cleaning Functions',
        database: 'SalesDB',
        topics: ['strftime', 'TRIM / LOWER', 'Date filtering'],
        practicalFocus:
          'Normalize customer emails/names and extract year-month cohorts cleanly using SQLite strftime() and date ranges.',
        exampleSql: `SELECT\n  customer_id,\n  UPPER(country) AS country_code,\n  LOWER(TRIM(email)) AS clean_email,\n  strftime('%Y-%m', signup_date) AS signup_month\nFROM Customers\nWHERE signup_date >= '2025-06-01'\nORDER BY signup_date DESC\nLIMIT 15;`,
        linkedChallengeIds: [],
        estimatedMinutes: 70,
      },
      {
        id: 'w1-d5',
        weekNumber: 1,
        dayNumber: 5,
        title: 'Week 1 Mixed Drill & Fundamentals Assessment',
        isWeeklyAssessment: true,
        isMixedReview: true,
        database: 'SalesDB',
        topics: ['Mixed Fundamentals', 'WHERE', 'DISTINCT', 'IS NULL'],
        practicalFocus:
          'Retrieve, filter, and clean customer, employee, and product datasets under weekly assessment criteria.',
        exampleSql: `SELECT DISTINCT\n  country,\n  city,\n  segment\nFROM Customers\nWHERE segment IN ('Enterprise', 'SMB')\n  AND signup_date BETWEEN '2025-01-01' AND '2025-12-31'\nORDER BY country ASC, city ASC;`,
        linkedChallengeIds: ['ch-13', 'ch-1', 'ch-2'],
        estimatedMinutes: 85,
      },
    ],
  },
  {
    weekNumber: 2,
    title: 'Aggregations and Joins',
    subtitle: 'Summaries, HAVING, INNER/LEFT JOINs, keys, and unmatched/duplicate detection',
    practicalSummary: 'Build sales reports combining customers, orders and products.',
    tasks: [
      {
        id: 'w2-d1',
        weekNumber: 2,
        dayNumber: 1,
        title: 'COUNT, SUM, AVG, MIN, MAX & GROUP BY',
        database: 'SalesDB',
        topics: ['COUNT', 'SUM', 'AVG', 'MIN', 'MAX', 'GROUP BY'],
        practicalFocus:
          'Summarize revenue, order counts, and averages across sales channels while respecting GROUP BY grain.',
        exampleSql: `SELECT\n  sales_channel,\n  COUNT(*) AS total_orders,\n  ROUND(AVG(shipping_cost), 2) AS avg_shipping,\n  MIN(order_date) AS first_order,\n  MAX(order_date) AS latest_order\nFROM Orders\nGROUP BY sales_channel\nORDER BY total_orders DESC;`,
        linkedChallengeIds: ['ch-3'],
        estimatedMinutes: 75,
      },
      {
        id: 'w2-d2',
        weekNumber: 2,
        dayNumber: 2,
        title: 'HAVING & Conditional Aggregation',
        database: 'SalesDB',
        topics: ['HAVING', 'CASE WHEN', 'COUNT DISTINCT'],
        practicalFocus:
          'Filter grouped summaries with HAVING and build single-scan completion and cancellation rate KPIs.',
        exampleSql: `SELECT\n  sales_channel,\n  COUNT(*) AS orders,\n  SUM(CASE WHEN status = 'Completed' THEN 1 ELSE 0 END) AS completed_orders,\n  ROUND(100.0 * SUM(CASE WHEN status = 'Completed' THEN 1 ELSE 0 END) / COUNT(*), 1) AS completion_pct\nFROM Orders\nGROUP BY sales_channel\nHAVING COUNT(*) >= 20\nORDER BY completion_pct DESC;`,
        linkedChallengeIds: ['ch-4', 'ch-14'],
        estimatedMinutes: 80,
      },
      {
        id: 'w2-d3',
        weekNumber: 2,
        dayNumber: 3,
        title: 'INNER JOIN, LEFT JOIN & Primary/Foreign Keys',
        database: 'SalesDB',
        topics: ['INNER JOIN', 'LEFT JOIN', 'Primary & Foreign Keys'],
        practicalFocus:
          'Join Customers, Orders, and Products safely while preserving unmatched parent rows via LEFT JOIN.',
        exampleSql: `SELECT\n  p.product_name,\n  COALESCE(SUM(od.quantity), 0) AS units_sold\nFROM Products p\nLEFT JOIN OrderDetails od ON p.product_id = od.product_id\nGROUP BY p.product_id, p.product_name\nORDER BY units_sold ASC;`,
        linkedChallengeIds: ['ch-5'],
        estimatedMinutes: 80,
      },
      {
        id: 'w2-d4',
        weekNumber: 2,
        dayNumber: 4,
        title: 'Multi-Table Joins, Duplicates & Unmatched Records',
        database: 'HRDB',
        topics: ['Multiple JOINs', 'Self JOIN', 'Duplicate Audit'],
        practicalFocus:
          'Chain multi-table joins across org hierarchies and catch duplicate or unmatched records using GROUP BY HAVING.',
        exampleSql: `SELECT\n  m.full_name AS manager_name,\n  COUNT(e.employee_id) AS direct_reports\nFROM Employees e\nJOIN Employees m ON e.manager_id = m.employee_id\nWHERE e.employment_status = 'Active'\nGROUP BY m.employee_id, m.full_name\nHAVING COUNT(e.employee_id) >= 3\nORDER BY direct_reports DESC;`,
        linkedChallengeIds: ['ch-6'],
        estimatedMinutes: 80,
      },
      {
        id: 'w2-d5',
        weekNumber: 2,
        dayNumber: 5,
        title: 'Week 2 Mixed Drill & Sales Joins Assessment',
        isWeeklyAssessment: true,
        isMixedReview: true,
        database: 'SalesDB',
        topics: ['Mixed Aggregations & Joins', 'GROUP BY', 'HAVING', 'LEFT JOIN'],
        practicalFocus:
          'Build complete multi-table sales and margin reports combining Customers, Orders, OrderDetails, and Products.',
        exampleSql: `SELECT\n  cat.category_name,\n  COUNT(DISTINCT o.order_id) AS orders,\n  SUM(od.quantity) AS units_sold,\n  ROUND(SUM(od.quantity * (od.unit_price - p.cost_price)), 2) AS gross_profit\nFROM OrderDetails od\nJOIN Orders o ON od.order_id = o.order_id\nJOIN Products p ON od.product_id = p.product_id\nJOIN Categories cat ON p.category_id = cat.category_id\nWHERE o.status IN ('Completed', 'Shipped')\nGROUP BY cat.category_name\nORDER BY gross_profit DESC;`,
        linkedChallengeIds: ['ch-4', 'ch-5', 'ch-12'],
        estimatedMinutes: 90,
      },
    ],
  },
  {
    weekNumber: 3,
    title: 'Subqueries, CTEs and Window Functions',
    subtitle: 'EXISTS, WITH CTEs, ROW_NUMBER/RANK/DENSE_RANK, LAG/LEAD & running totals',
    practicalSummary: 'Find top products, repeat customers, latest orders and monthly sales trends.',
    tasks: [
      {
        id: 'w3-d1',
        weekNumber: 3,
        dayNumber: 1,
        title: 'Subqueries, Correlated Subqueries, IN & EXISTS',
        database: 'MarketingDB',
        topics: ['Subqueries', 'Correlated subqueries', 'IN', 'EXISTS', 'NOT EXISTS'],
        practicalFocus:
          'Filter high-LTV prospects and campaigns accurately using EXISTS and NULL-safe NOT EXISTS anti-joins.',
        exampleSql: `SELECT c.customer_id, c.full_name, c.ltv_tier\nFROM Customers c\nWHERE c.ltv_tier = 'High'\n  AND NOT EXISTS (\n    SELECT 1 FROM Conversions cv WHERE cv.customer_id = c.customer_id\n  )\nORDER BY c.customer_id;`,
        linkedChallengeIds: ['ch-15'],
        estimatedMinutes: 80,
      },
      {
        id: 'w3-d2',
        weekNumber: 3,
        dayNumber: 2,
        title: 'CTEs with WITH & Multi-Grain Aggregation',
        database: 'MarketingDB',
        topics: ['CTE', 'Multiple CTEs', 'UNION ALL'],
        practicalFocus:
          'Pre-aggregate separate fact tables inside CTEs to prevent many-to-many join row multiplication.',
        exampleSql: `WITH Spend AS (\n  SELECT campaign_id, ROUND(SUM(spend_amount), 2) AS spend\n  FROM AdSpend GROUP BY campaign_id\n),\nRev AS (\n  SELECT campaign_id, ROUND(SUM(revenue_generated), 2) AS rev\n  FROM Conversions GROUP BY campaign_id\n)\nSELECT c.campaign_name, s.spend, COALESCE(r.rev, 0) AS rev\nFROM Campaigns c\nJOIN Spend s ON c.campaign_id = s.campaign_id\nLEFT JOIN Rev r ON c.campaign_id = r.campaign_id\nORDER BY rev DESC;`,
        linkedChallengeIds: ['ch-7', 'ch-16'],
        estimatedMinutes: 80,
      },
      {
        id: 'w3-d3',
        weekNumber: 3,
        dayNumber: 3,
        title: 'ROW_NUMBER, RANK, DENSE_RANK & PARTITION BY',
        database: 'HRDB',
        topics: ['ROW_NUMBER', 'RANK', 'DENSE_RANK', 'PARTITION BY'],
        practicalFocus:
          'Extract latest records per entity (latest salary/order) and rank Top-N earners or products per group.',
        exampleSql: `WITH LatestSal AS (\n  SELECT employee_id, base_salary,\n    ROW_NUMBER() OVER (PARTITION BY employee_id ORDER BY effective_date DESC) AS rn\n  FROM Salaries\n)\nSELECT e.full_name, ls.base_salary\nFROM Employees e\nJOIN LatestSal ls ON e.employee_id = ls.employee_id AND ls.rn = 1\nORDER BY ls.base_salary DESC\nLIMIT 10;`,
        linkedChallengeIds: ['ch-8'],
        estimatedMinutes: 85,
      },
      {
        id: 'w3-d4',
        weekNumber: 3,
        dayNumber: 4,
        title: 'LAG, LEAD, Running Totals & Moving Averages',
        database: 'SalesDB',
        topics: ['LAG', 'LEAD', 'Running totals', 'Moving averages'],
        practicalFocus:
          'Compare period-over-period revenue changes, compute cumulative totals, and build 3-month rolling averages.',
        exampleSql: `WITH Monthly AS (\n  SELECT strftime('%Y-%m', payment_date) AS ym, ROUND(SUM(amount), 2) AS rev\n  FROM Payments WHERE payment_status = 'Paid'\n  GROUP BY strftime('%Y-%m', payment_date)\n)\nSELECT\n  ym, rev,\n  LAG(rev) OVER (ORDER BY ym) AS prev_rev,\n  ROUND(AVG(rev) OVER (ORDER BY ym ROWS BETWEEN 2 PRECEDING AND CURRENT ROW), 2) AS ma_3m\nFROM Monthly ORDER BY ym;`,
        linkedChallengeIds: ['ch-9', 'ch-10'],
        estimatedMinutes: 85,
      },
      {
        id: 'w3-d5',
        weekNumber: 3,
        dayNumber: 5,
        title: 'Week 3 Mixed Drill & Window Functions Assessment',
        isWeeklyAssessment: true,
        isMixedReview: true,
        database: 'SalesDB',
        topics: ['Mixed CTEs & Windows', 'Top-N Per Group', 'LAG'],
        practicalFocus:
          'Solve mixed-topic challenges combining CTEs, latest-order deduplication, Top-N ranking, and monthly trends.',
        exampleSql: `WITH CustLatest AS (\n  SELECT customer_id, order_id, order_date,\n    ROW_NUMBER() OVER (PARTITION BY customer_id ORDER BY order_date DESC, order_id DESC) AS rn\n  FROM Orders\n)\nSELECT c.full_name, cl.order_id AS latest_order_id, cl.order_date\nFROM Customers c\nJOIN CustLatest cl ON c.customer_id = cl.customer_id AND cl.rn = 1\nORDER BY cl.order_date DESC LIMIT 10;`,
        linkedChallengeIds: ['ch-8', 'ch-9', 'ch-21'],
        estimatedMinutes: 90,
      },
    ],
  },
  {
    weekNumber: 4,
    title: 'Business Analytics with SQL',
    subtitle: 'MoM/YoY growth, margins, segmentation, retention/churn, cohorts & marketing ROAS',
    practicalSummary: 'Analyse realistic e-commerce and marketing datasets and generate business insights.',
    tasks: [
      {
        id: 'w4-d1',
        weekNumber: 4,
        dayNumber: 1,
        title: 'Month-over-Month & Year-over-Year Revenue Growth',
        database: 'SalesDB',
        topics: ['MoM growth', 'YoY growth', 'LAG', 'strftime'],
        practicalFocus:
          'Measure monthly growth percentages cleanly using CTEs and LAG while protecting against zero denominators.',
        exampleSql: `WITH Monthly AS (\n  SELECT strftime('%Y-%m', payment_date) AS ym, ROUND(SUM(amount), 2) AS revenue\n  FROM Payments WHERE payment_status = 'Paid'\n  GROUP BY strftime('%Y-%m', payment_date)\n)\nSELECT ym, revenue, LAG(revenue) OVER (ORDER BY ym) AS prev_rev,\n  ROUND(100.0 * (revenue - LAG(revenue) OVER (ORDER BY ym)) / NULLIF(LAG(revenue) OVER (ORDER BY ym), 0), 2) AS mom_growth_pct\nFROM Monthly ORDER BY ym;`,
        linkedChallengeIds: ['ch-9'],
        estimatedMinutes: 80,
      },
      {
        id: 'w4-d2',
        weekNumber: 4,
        dayNumber: 2,
        title: 'Revenue Mix & Gross Profitability Analysis',
        database: 'SalesDB',
        topics: ['Revenue analysis', 'Margin Analysis', 'SUM OVER ()'],
        practicalFocus:
          'Quantify segment revenue share (%) alongside SKU-level gross profit contribution.',
        exampleSql: `WITH Seg AS (\n  SELECT c.segment, ROUND(SUM(p.amount), 2) AS rev\n  FROM Customers c\n  JOIN Orders o ON c.customer_id = o.customer_id\n  JOIN Payments p ON o.order_id = p.order_id\n  WHERE p.payment_status = 'Paid' GROUP BY c.segment\n)\nSELECT segment, rev, ROUND(100.0 * rev / SUM(rev) OVER (), 2) AS share_pct\nFROM Seg ORDER BY rev DESC;`,
        linkedChallengeIds: ['ch-11', 'ch-12'],
        estimatedMinutes: 80,
      },
      {
        id: 'w4-d3',
        weekNumber: 4,
        dayNumber: 3,
        title: 'Customer Segmentation, Retention, Churn & Cohorts',
        database: 'SalesDB',
        topics: ['Customer segmentation', 'Customer retention', 'Cohort analysis'],
        practicalFocus:
          'Classify buyers into retention tiers and inspect first-purchase cohorts using MIN(order_date) and LEFT JOIN.',
        exampleSql: `WITH FirstOrder AS (\n  SELECT customer_id, strftime('%Y-%m', MIN(order_date)) AS cohort_month, COUNT(*) AS orders\n  FROM Orders WHERE status != 'Cancelled'\n  GROUP BY customer_id\n)\nSELECT cohort_month, COUNT(*) AS acquired_buyers,\n  SUM(CASE WHEN orders >= 2 THEN 1 ELSE 0 END) AS repeat_buyers\nFROM FirstOrder GROUP BY cohort_month ORDER BY cohort_month;`,
        linkedChallengeIds: ['ch-17'],
        estimatedMinutes: 85,
      },
      {
        id: 'w4-d4',
        weekNumber: 4,
        dayNumber: 4,
        title: 'Funnel, Conversion Rate & Marketing ROAS',
        database: 'MarketingDB',
        topics: ['Funnel analysis', 'ROAS', 'CTR / CPC', 'Marketing performance'],
        practicalFocus:
          'Compute funnel conversion rates, CPC, CTR, and ROAS across channels and campaigns without fan-out bugs.',
        exampleSql: `SELECT conversion_type, COUNT(*) AS conversions, ROUND(SUM(revenue_generated), 2) AS total_revenue\nFROM Conversions\nGROUP BY conversion_type\nORDER BY conversions DESC;`,
        linkedChallengeIds: ['ch-18'],
        estimatedMinutes: 85,
      },
      {
        id: 'w4-d5',
        weekNumber: 4,
        dayNumber: 5,
        title: 'Week 4 Mixed Drill & Business Analytics Assessment',
        isWeeklyAssessment: true,
        isMixedReview: true,
        database: 'MarketingDB',
        topics: ['Business KPIs', 'Segmentation', 'ROAS', 'Profitability'],
        practicalFocus:
          'Analyze end-to-end e-commerce and marketing performance to explain growth drivers and retention gaps.',
        exampleSql: `SELECT * FROM vw_CampaignROI ORDER BY total_revenue DESC;`,
        linkedChallengeIds: ['ch-11', 'ch-17', 'ch-18'],
        estimatedMinutes: 90,
      },
    ],
  },
  {
    weekNumber: 5,
    title: 'Real-World SQL Projects',
    subtitle: 'E-commerce Analytics, Marketing Analytics & Business Performance end-to-end',
    practicalSummary: 'Work independently across 3 complete projects, validate results and explain findings.',
    tasks: [
      {
        id: 'w5-d1',
        weekNumber: 5,
        dayNumber: 1,
        title: 'Project 1 (Part A): E-Commerce Revenue & Margin Pipeline',
        database: 'SalesDB',
        topics: ['E-commerce Analytics', 'Revenue', 'Margin'],
        practicalFocus:
          'Complete Project 1 Steps 1–2: settled revenue by sales channel, AOV, and category gross margin.',
        exampleSql: `SELECT * FROM vw_ProductRevenue ORDER BY gross_margin DESC LIMIT 10;`,
        linkedChallengeIds: [],
        linkedProjectId: 'proj-ecommerce',
        linkedProjectStepIds: ['pe-1', 'pe-2'],
        estimatedMinutes: 80,
      },
      {
        id: 'w5-d2',
        weekNumber: 5,
        dayNumber: 2,
        title: 'Project 1 (Part B): VIP Customers & Product Stock Coverage',
        database: 'SalesDB',
        topics: ['E-commerce Analytics', 'Products', 'Customer Behaviour'],
        practicalFocus:
          'Identify top spenders (Project 1 Step 3) and audit SKU demand vs stock across all products.',
        exampleSql: `SELECT segment, COUNT(*) AS buyers FROM Customers GROUP BY segment;`,
        linkedChallengeIds: [],
        linkedProjectId: 'proj-ecommerce',
        linkedProjectStepIds: ['pe-3'],
        estimatedMinutes: 80,
      },
      {
        id: 'w5-d3',
        weekNumber: 5,
        dayNumber: 3,
        title: 'Project 2: Marketing Spend, Conversions & ROAS',
        database: 'MarketingDB',
        topics: ['Marketing Analytics', 'Campaign Spend', 'ROAS'],
        practicalFocus:
          'Deliver the Marketing Campaign Performance project: cost per conversion, channel ROAS, and budget takeaways.',
        exampleSql: `SELECT channel_name, COUNT(*) AS campaigns FROM Campaigns c JOIN Channels ch ON c.channel_id = ch.channel_id GROUP BY channel_name;`,
        linkedChallengeIds: ['ch-7'],
        linkedProjectId: 'proj-marketing',
        linkedProjectStepIds: ['pm-1'],
        estimatedMinutes: 85,
      },
      {
        id: 'w5-d4',
        weekNumber: 5,
        dayNumber: 4,
        title: 'Project 3: Business Performance, Retention & Regional Trends',
        database: 'SalesDB',
        topics: ['Business Performance', 'Retention', 'Regional Segmentation'],
        practicalFocus:
          'Complete Customer Retention Analysis (repeat buyer rates by segment) alongside regional H1 performance.',
        exampleSql: `SELECT country, COUNT(*) AS orders, ROUND(SUM(order_total), 2) AS value FROM vw_OrderSummary GROUP BY country ORDER BY value DESC;`,
        linkedChallengeIds: ['ch-19'],
        linkedProjectId: 'proj-retention',
        linkedProjectStepIds: ['pr-1', 'pr-2'],
        estimatedMinutes: 85,
      },
      {
        id: 'w5-d5',
        weekNumber: 5,
        dayNumber: 5,
        title: 'Week 5 Project Validation & Executive Findings Review',
        isWeeklyAssessment: true,
        isMixedReview: true,
        database: 'SalesDB',
        topics: ['Result Validation', 'Executive Storytelling', 'Reconciliation'],
        practicalFocus:
          'Reconcile Payments vs Order totals, verify zero join duplication, and explain key analytical findings.',
        exampleSql: `SELECT p.payment_status, COUNT(*) AS cnt, ROUND(SUM(p.amount), 2) AS total_amount FROM Payments p GROUP BY p.payment_status ORDER BY total_amount DESC;`,
        linkedChallengeIds: ['ch-19', 'ch-20'],
        estimatedMinutes: 90,
      },
    ],
  },
  {
    weekNumber: 6,
    title: 'Interview Preparation',
    subtitle: 'Mixed SQL interview rounds, debugging, optimization, and timed final assessment',
    practicalSummary: 'Solve timed Data Analyst SQL interview questions and pass the final practical assessment.',
    tasks: [
      {
        id: 'w6-d1',
        weekNumber: 6,
        dayNumber: 1,
        title: 'JOIN & Aggregation Interview Challenges',
        database: 'SalesDB',
        topics: ['Interview JOINs', 'GROUP BY', 'HAVING', 'Revenue share'],
        practicalFocus:
          'Practice high-frequency screen questions mixing multi-table joins, HAVING thresholds, and share percentages.',
        exampleSql: `SELECT c.segment, COUNT(DISTINCT o.order_id) AS orders\nFROM Customers c LEFT JOIN Orders o ON c.customer_id = o.customer_id\nGROUP BY c.segment;`,
        linkedChallengeIds: ['ch-4', 'ch-6', 'ch-11'],
        estimatedMinutes: 80,
      },
      {
        id: 'w6-d2',
        weekNumber: 6,
        dayNumber: 2,
        title: 'Subquery, CTE & Window Function Interview Problems',
        database: 'HRDB',
        topics: ['CTE Interviews', 'DENSE_RANK', 'LAG', 'Top-N Per Group'],
        practicalFocus:
          'Solve classic Top-N per category/department and LAG salary progression interview prompts cleanly.',
        exampleSql: `SELECT e.full_name, s.effective_date, s.base_salary\nFROM Employees e JOIN Salaries s ON e.employee_id = s.employee_id\nORDER BY e.full_name, s.effective_date;`,
        linkedChallengeIds: ['ch-10', 'ch-21'],
        estimatedMinutes: 85,
      },
      {
        id: 'w6-d3',
        weekNumber: 6,
        dayNumber: 3,
        title: 'Business Case-Based SQL Questions',
        database: 'MarketingDB',
        topics: ['Business cases', 'Retention', 'Attribution'],
        practicalFocus:
          'Translate open-ended stakeholder metrics (churn risk, channel ROI) into crisp, defensible SQL queries.',
        exampleSql: `SELECT ltv_tier, COUNT(*) AS leads FROM Customers GROUP BY ltv_tier;`,
        linkedChallengeIds: ['ch-15', 'ch-17', 'ch-18'],
        estimatedMinutes: 85,
      },
      {
        id: 'w6-d4',
        weekNumber: 6,
        dayNumber: 4,
        title: 'Debugging, Data Integrity & Query Optimization Basics',
        database: 'SalesDB',
        topics: ['Debugging', 'EXPLAIN QUERY PLAN', 'SARGable filters', 'Data integrity'],
        practicalFocus:
          'Spot non-SARGable filters with EXPLAIN QUERY PLAN, fix NULL traps, and run compensation band integrity audits.',
        exampleSql: `EXPLAIN QUERY PLAN\nSELECT order_id, order_date, status\nFROM Orders\nWHERE order_date >= '2026-01-01' AND order_date < '2026-07-01';`,
        linkedChallengeIds: ['ch-19', 'ch-20'],
        estimatedMinutes: 80,
      },
      {
        id: 'w6-d5',
        weekNumber: 6,
        dayNumber: 5,
        title: 'Timed SQL & Final Practical Data Analyst Assessment',
        isWeeklyAssessment: true,
        isMixedReview: true,
        database: 'SalesDB',
        topics: ['Timed SQL Assessment', 'Final Practical Exam', 'Interview Readiness'],
        practicalFocus:
          'Complete a timed multi-step Data Analyst interview assessment in AI Mentor and verify all core interview challenges.',
        exampleSql: `-- Final Assessment Readiness Check\nSELECT category_name, product_name, gross_revenue, gross_margin\nFROM vw_ProductRevenue\nORDER BY gross_margin DESC LIMIT 5;`,
        linkedChallengeIds: ['ch-10', 'ch-11', 'ch-21'],
        estimatedMinutes: 90,
      },
    ],
  },
];

export const ALL_STUDY_PLAN_TASKS: StudyPlanTask[] = SIX_WEEK_STUDY_PLAN.flatMap((w) => w.tasks);
