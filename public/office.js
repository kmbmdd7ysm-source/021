const key = '021:cv:' + location.pathname
const $ = (s) => document.querySelector(s)
const saved = () => {
  const url = sessionStorage.getItem(key)
  if (url?.startsWith(location.pathname + '?')) {
    $('#view').href = url
    $('#view').textContent = '↗ ' + new URL(url, location.href).searchParams.get('tab')
  }
}
$('#save').onclick = () => {
  sessionStorage.setItem(key, location.pathname + location.search)
  saved()
}
saved()
if ($('#export'))
  $('#export').onclick = () => {
    const rows = [...document.querySelectorAll('#results>details>summary')].map(
      (el) => '" \'' + el.textContent.replace(/[\r\n]/g, ' ').replaceAll('"', '""') + '"',
    )
    const a = document.createElement('a')
    a.download = '021.csv'
    a.href = URL.createObjectURL(new Blob(['\ufeff' + rows.join('\r\n')], { type: 'text/csv' }))
    a.click()
    URL.revokeObjectURL(a.href)
  }
