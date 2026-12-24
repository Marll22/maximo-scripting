# Creating master preventive maintenance

- **Source URL:** https://www.ibm.com/docs/en/maximo-manage/cd?topic=maintenance-creating-master-preventive
- **Source Type:** Official Vendor
- **Format:** WebFetch (extracted Markdown)
- **Retrieved:** 2026-12-23

---

Creating master preventive maintenance | IBM Maximo Manage Continuous Delivery | IBM Documentation

# Creating master preventive maintenance

Create a master preventive maintenance (PM) record to create associated PMs and maintain scheduling information for associated PMs.

## Procedure

1. In the Master PM application, on the toolbar, click New Master PM. If the Master PM field is empty, enter a value.
2. Enter a description field. Click Long Description if you need more space.
3. If you are creating associated PMs for assets and locations that have rotating items, enter the identifier in the Item field.
4. If you want to create associated PMs for the location of an item, select the Create Associated PMs for Item's Location check box. If you want to create associated PMs for the asset of an item, select the Create Associated PMs for Item's Asset check box.

If you do not select the checkboxes, you will not see the asset or location associated with that item in the Create Associated PMs window.
5. Fill in the remaining required fields, along with other fields as appropriate.
6. On the Frequency tab, define the frequency with which you want the associated PMs to generate work orders. The master PM frequency can be time-based, meter-based, or both.

- For time-based master PMs, define the frequency criteria. Select the Update Time Based Information in Existing PMs check box if you want to update the following fields every time you update this master PM's associated PMs: Frequency, Frequency Units, and Alert Lead.
- For meter-based master PMs, define the frequency criteria. Select the Update Meter Based Information in Existing PMs check box if you want to update the following fields when you update the associated PMs: Frequency, Alert Lead, and Generate WO Ahead By.

Attention:

If an associated PM has a different frequency than its master PM, updating the associated PM overwrites the frequency data. Any changes made to the associated PM are lost during the update. To keep the frequency data on the associated PM, select the Override Updates from Master PM checkbox in the associated PM record.
7. If the master PM is a seasonal PM, enter the days, dates, or both that you want the associated PMs to be active on the Seasonal Dates tab. Select the Update Existing PMs Seasonal Dates checkbox if you want to update seasonal information on associated PMs when you select the Update Associated PMs action. Any changes that you made to the seasonal dates of an associated PM are lost during an update.
8. On the Job Plan Sequence tab, enter job plan data for the master PM. Select the Update Job Plan Sequence in Existing PMs checkbox if you want to update job plan data on associated PMs when you select the Update Associated PMs action. Any changes that you made to job plan data on an associated PM are lost during an update.
9. Save the record.