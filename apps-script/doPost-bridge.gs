/**
 * Paste this doPost(e) function at the bottom of your existing Code.gs
 * in Google Apps Script, then click Deploy -> Manage deployments -> Edit -> New version.
 * It connects your Android / PWA app directly to your existing Sheet functions.
 */
function doPost(e) {
  try {
    var body = JSON.parse((e && e.postData && e.postData.contents) || '{}');
    var action = body.action || '';
    var token = body.token || null;
    var p = body.payload || {};
    var out;

    if (action === 'ping') {
      out = { ok: true, pong: true, app: 'Harmony Haven API', timestamp: new Date().toISOString() };
    } else if (action === 'login') {
      out = login(p.username || '', p.password || '');
    } else if (action === 'viewerLogin') {
      out = viewerLogin(p.code || '');
    } else if (action === 'checkSession') {
      out = checkSession(token);
    } else if (action === 'getFormData') {
      out = getFormData(token);
    } else if (action === 'getBookings') {
      out = getBookings(Number(p.year), Number(p.month), token);
    } else if (action === 'getAvailableRooms') {
      out = getAvailableRooms(token, p.checkIn, p.checkOut, p.type, p.excludeId || '');
    } else if (action === 'addBooking') {
      out = addBooking(token, p.data);
    } else if (action === 'updateBooking') {
      out = updateBooking(token, p.id, p.data);
    } else if (action === 'setRoomStatus') {
      out = setRoomStatus(token, p.id, p.actionType);
    } else if (action === 'getVersion') {
      out = getVersion(token);
    } else if (action === 'batchSync') {
      out = batchSync(token, p.items || []);
    } else if (action === 'cancelBooking') {
      out = cancelBooking(token, p.id, Boolean(p.whole));
    } else {
      out = { ok: false, message: 'Unknown action: ' + action };
    }

    return ContentService
      .createTextOutput(JSON.stringify(out))
      .setMimeType(ContentService.MimeType.JSON);
  } catch (err) {
    return ContentService
      .createTextOutput(JSON.stringify({ ok: false, message: err && err.message ? err.message : String(err) }))
      .setMimeType(ContentService.MimeType.JSON);
  }
}
