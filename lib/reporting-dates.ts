/** Only nationwide periodic schedules are safely inferable from filing frequency. */
export function nextReportDue(frequency:string|null,rows:{report_type:string;due_date:string}[],now=new Date()):Date|null {
  const applicable=rows.filter((r)=>Date.parse(r.due_date)>=now.valueOf()&&(frequency==="M"?/^M(\d+)$/.test(r.report_type):frequency==="Q"?/^(Q[123]|YE)$/.test(r.report_type):false));
  applicable.sort((a,b)=>a.due_date.localeCompare(b.due_date));return applicable[0]?new Date(applicable[0].due_date):null;
}
