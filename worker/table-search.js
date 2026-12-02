// Reusable live filter for .ta-table rows. Wrap the search box and the table in [data-table-search].
function tableSearchBox(ctx,opts={}){
  const ph=opts.placeholder||t(ctx,'Raadi shirkad ama ticker','Search company or ticker');
  const clear=t(ctx,'Tirtir raadinta','Clear search');
  return '<div class="ta-search">'+
    '<label class="ta-search-field"><span class="visually-hidden">'+escape(ph)+'</span>'+
    '<input type="search" class="ta-search-input" placeholder="'+escape(ph)+'" autocomplete="off" spellcheck="false">'+
    '<button type="button" class="ta-search-clear" hidden aria-label="'+escape(clear)+'">×</button></label></div>';
}
function tableSearchEmptyRow(ctx,cols){
  return '<tr class="ta-search-empty" hidden><td colspan="'+cols+'">'+t(ctx,'Natiijo lama helin','No results')+'</td></tr>';
}
function tableSearchScript(){
  return '<script>(function(){document.querySelectorAll("[data-table-search]").forEach(function(root){var input=root.querySelector(".ta-search-input");var clear=root.querySelector(".ta-search-clear");var table=root.querySelector("table.ta-table");if(!input||!table)return;var body=table.tBodies[0];if(!body)return;function rows(){return Array.prototype.filter.call(body.rows,function(r){return!r.classList.contains("ta-search-empty")})}function empty(){return body.querySelector("tr.ta-search-empty")}function apply(){var q=(input.value||"").trim().toLowerCase();if(clear)clear.hidden=!q;var n=0;rows().forEach(function(r){var hay=r.getAttribute("data-ta-q")||r.textContent||"";var show=!q||hay.toLowerCase().indexOf(q)!==-1;r.hidden=!show;if(show)n++});var el=empty();if(el)el.hidden=n!==0}input.addEventListener("input",apply);input.addEventListener("search",apply);if(clear)clear.addEventListener("click",function(){input.value="";input.focus();apply()})})})();</script>';
}
