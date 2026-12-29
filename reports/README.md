# The Monday routine: weekly and monthly sales reports

**Taps are not sales.** The website counts what people wanted. Only the owner knows what they paid for.

## Every Monday
1. Ask the owner for last week's orders and sales, Monday to Sunday. Crop out names, numbers, payouts and bank details first.
2. Put the numbers in `owner-numbers/` (Git ignores it). The file name starts with the week's Monday.
   - `2027-01-25-sales.csv`: `week,channel,orders,inr,menu_opens,bad_orders,rating,note`. One line each for zomato, shop and whatsapp. Leave a line out if it wasn't shared. Never write 0 for "not shared".
   - `2027-01-25-dishes.csv`, optional: `week,channel,dessert,product_id,sold`. `product_id` may be empty.
   - `2027-01-25-days.csv`, optional: `starts,ends,kind,name`. Kinds: festival, school_holiday, offer, closed, weather, other.
   - `2027-01-25-ideas.csv`, optional: `week,slot,kind,dessert,say,because,done_on`. Up to 3 ideas. To mark last week's idea as done, add a line with last week's Monday, its slot and the `done_on` date.
3. Check and save. It shows everything first and waits for your yes.
```powershell
npm run week -- 2027-01-25 --live
```
4. Make the report. It only reads.
```powershell
npm run report -- 2027-01-25 --live
```
For a month, use the month. It takes the weeks whose Monday is in it, so weekly sales always add up.
```powershell
npm run report -- 2027-01 --live
```
Leave out `--live` to practise on the local copy.

## Using Claude for the advice
The report also saves a `-facts.json` file next to the page. Give Claude that file and ask for advice. These rules keep the advice honest:
- Use only numbers in the file. Quote the number behind every idea.
- Never call taps sales, and never add website counts to sales.
- Say "after", not "because". Mention festivals and offers from `special` and the notes.
- "Not shared" is not 0.
- If `enough` is false, give the numbers and no advice.
- Three ideas at most, each something the shop can do this week, each with what to measure next Monday.
- `recentIdeas` were suggested already. Don't repeat them unless the owner did them and they worked.

Then you choose. Save the ones you pick in the ideas file, so next week's report can say if they worked.

## How the report decides
| It says | Only when |
|---|---|
| Any advice at all | 7 counted days and 100 visits |
| Looked at, but not added | 20 people opened it, it wasn't sold out, and luck would do this less than 1 time in 1,000 |
| Hidden gem | The same, over 4 weeks, for a dessert few people open |
| A price change is clear | 20 people opened it before and after, and luck would do this less than 1 time in 100 |
| Why the money moved | Both weeks have orders and sales. Extra orders and bigger orders add up to the whole change |
