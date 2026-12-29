# Changes to cafe-forecast.xlsx

Clean copy: cafe-forecast-clean.xlsx. The original file has not been changed.

## Needs your answer

1. Forecast!H7: total revenue is typed as 8,420,000, but April to September add up to 8,405,050. Shall I replace it with =SUM(B7:G7)?
2. Forecast!D5: June orders are typed as 5,100. Every other month is the month before plus 8%, which would give 4,899. Is June deliberate? It raises every later month too.
3. Forecast!F8: ingredient costs are 34% of revenue in every month except August, where the formula uses 36%. Is that deliberate?
4. The 8% growth and the 34% cost share are typed inside 10 formulas. Shall I move them to two labelled input cells, so you can change them in one place? Who agreed these two assumptions?
5. The summary said revenue grows "by over 60%" from April to September. The cells give 53%. The line now says only that it grows every month. Which figure should the client see?
6. There is a hidden sheet, calc_tmp, with an old rent of 95,000. The forecast uses 120,000. The client can unhide it. May I remove it?
7. Which currency is this? No cell says so, and no unit is shown.
8. GST rate (B13) is stored as text and no formula uses it. Are the revenue figures with or without GST?

## What changed (25)

### 1. Sheet1, cell A1

**Before**

> 🚀 Neem Café: Comprehensive Revenue & Growth Dashboard 📈

**After**

> Neem Café forecast, April to September

**Why:** Says what the sheet holds

### 2. Sheet1, cell A2

**Before**

> This robust financial model leverages key assumptions to provide actionable insights into performance across the first half of the year.

**After**

> Orders grow 8% a month, except June. Revenue is orders times average order value.

**Why:** The old line praised the model; this one says how it works, taken from the formulas

### 3. In 10 places

**Why:** Emoji removed and labels in sentence case

- Sheet1, cell A4: 📊 Metric → Item
- Sheet1, cell A5: 👥 Orders → Orders
- Sheet1, cell A6: 💵 Average Order Value → Average order value
- Sheet1, cell A7: 💰 Revenue → Revenue
- Sheet1, cell A8: 🥐 Ingredient Costs → Ingredient costs
- Sheet1, cell A9: 👩‍🍳 Staff → Staff
- Sheet1, cell A10: 🏠 Rent → Rent
- Sheet1, cell A11: Net Profit → Net profit
- Sheet1, cell A13: GST Rate → GST rate
- Key Insights, cell A1: ✨ Key Insights → Summary

### 4. Sheet1, cell A14

**Before**

> Note: figures are illustrative placeholders and can be adjusted as needed. Let me know if you would like me to add more scenarios!

**After**

> Note: these figures are illustrative and can be changed.

**Why:** Chatbot closing line removed; the warning stays

### 5. Sheet1, B5:H11

**Before**

> Number format: General

**After**

> Number format: #,##0 (47 cells; values unchanged)

**Why:** Same number style in the whole table; cells showed up to ten decimals

### 6. Sheet1

**Before**

> Headings scroll away

**After**

> Rows and columns above and left of B5 stay in view

**Why:** Month names and row labels stay in view

### 7. Sheet1, B4:H4

**Before**

> Alignment: automatic

**After**

> Alignment: right

**Why:** Month names stand above their numbers

### 8. Sheet1, page setup

**Before**

> Prints portrait, columns may run onto a second page

**After**

> Prints landscape, all columns on one page

**Why:** The Total column printed on a second page

### 9. Sheet1

**Before**

> Column widths

**After**

> A: 24, H: 13

**Why:** The total column was too narrow for its numbers

### 10. Sheet name

**Before**

> Sheet1

**After**

> Forecast

**Why:** Names the content

### 11. Key Insights, cell A3

**Before**

> ✅ Revenue demonstrates robust growth, soaring by over 60% between April and September.

**After**

> Revenue grows every month from April to September.

**Why:** The 60% does not match the cells (question 5)

### 12. Key Insights, cell A4

**Before**

> ✅ Net profit remains consistently positive, underscoring the resilience of the business model.

**After**

> There is a net profit in every month.

**Why:** Keeps the fact and drops the praise

### 13. Key Insights, cell A5

**Before**

> ✅ Ingredient costs are maintained at a stable 34% of revenue throughout the period.

**After**

> Ingredient costs are 34% of revenue, except in August, when they are 36%.

**Why:** The old line did not match the August formula (question 3)

### 14. Key Insights, cell A6

**Before**

> ✅ Leveraging strategic upselling could unlock significant additional value.

**After**

> (empty)

**Why:** No figure or plan behind it

### 15. Sheet name

**Before**

> Key Insights

**After**

> Summary

**Why:** Names the content

### 16. File properties

**Before**

> title: Untitled spreadsheet

**After**

> title: Neem Café forecast, April to September

**Why:** The file title was "Untitled spreadsheet"
