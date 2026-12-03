// v1.3
// Update version number each change

const SHEET_NAME = 'Queue';

function setup() {
  const ss = SpreadsheetApp.getActiveSpreadsheet();
  let sheet = ss.getSheetByName(SHEET_NAME);
  if (!sheet) {
    sheet = ss.insertSheet(SHEET_NAME);
    sheet.appendRow(['ID', 'Timestamp', 'Title', 'Body', 'Type', 'Duration', 'Sound']);
  }
}

// POST: Called by your external apps to push signage notifications & send emails
function doPost(e) {
  try {
    const data = JSON.parse(e.postData.contents);
    const ss = SpreadsheetApp.getActiveSpreadsheet();
    const sheet = ss.getSheetByName(SHEET_NAME) || ss.insertSheet(SHEET_NAME);

    const id = Utilities.getUuid();
    const timestamp = new Date().toISOString();
    const title = data.title || 'NOTIFICATION';
    const body = data.body || '';
    const type = data.type || 'info';
    const duration = Number(data.duration) || 30;
    const sound = data.sound || 'none';

    // 1. Push to Signage Queue unless marked emailOnly
    if (!data.emailOnly) {
      sheet.appendRow([id, timestamp, title, body, type, duration, sound]);
      if (sheet.getLastRow() > 51) {
        sheet.deleteRow(2);
      }
    }

    // 2. Standard New Order Alert to Olly
    if (title && title.startsWith('Order#')) {
      MailApp.sendEmail({
        to: 'ollyd@ollyisafish.com',
        subject: `New Fulfillment Alert: ${title}`,
        body: `${title}\n${body}\n\nOpen Fulfillment Hub: https://store.ollyisafish.com/fulfillment-hub.html`
      });
    }

    // 3. NIL Pick Resolution Emails (Refund Alert to Olly + Order Update to Customer)
    if (data.emailAction === 'NIL_PICK_RESOLUTION') {
      if (data.sendAdminRefundEmail) {
        MailApp.sendEmail({
          to: 'ollyd@ollyisafish.com',
          subject: `ACTION REQUIRED: PayPal Refund for Order #${data.orderId}`,
          body: [
            `A NIL Pick resolution requires a manual PayPal refund.`,
            ``,
            `Order ID: ${data.orderId}`,
            `Customer: ${data.customerName} (${data.customerEmail || 'No email'} | ${data.customerPhone || 'No phone'})`,
            `Original Total: $${Number(data.originalTotal || 0).toFixed(2)}`,
            `Refund Amount Due: $${Number(data.refundAmount || 0).toFixed(2)}`,
            `New Adjusted Order Total: $${Number(data.newTotal || 0).toFixed(2)}`,
            `Resolved By: ${data.resolvedBy}`,
            ``,
            `Resolution Details:`,
            `${data.summaryText}`,
            ``,
            `Log into PayPal to locate ${data.customerName}'s payment and issue a partial/full refund of $${Number(data.refundAmount || 0).toFixed(2)}.`
          ].join('\n')
        });
      }

      if (data.customerEmail) {
        MailApp.sendEmail({
          to: data.customerEmail,
          subject: `Update on Your Chaotic Commissary Order #${data.orderId}`,
          body: [
            `Hi ${data.customerName || 'there'},`,
            ``,
            `While preparing your Chaotic Commissary order (#${data.orderId}), one or more items were out of stock at the shelf:`,
            ``,
            `${data.summaryText}`,
            ``,
            data.refundAmount > 0
              ? `A PayPal refund of $${Number(data.refundAmount).toFixed(2)} is being initiated for the unavailable item(s), bringing your updated order total to $${Number(data.newTotal).toFixed(2)}.`
              : `Your updated order total is $${Number(data.newTotal).toFixed(2)}.`,
            ``,
            `Your remaining order is moving right back into fulfillment. Reply to this email if you have any questions!`,
            ``,
            `— Chaotic Commissary Team`
          ].join('\n')
        });
      }
    }

    return ContentService.createTextOutput(
      JSON.stringify({ status: 'ok', id: id })
    ).setMimeType(ContentService.MimeType.JSON);

  } catch (err) {
    return ContentService.createTextOutput(
      JSON.stringify({ status: 'error', message: err.toString() })
    ).setMimeType(ContentService.MimeType.JSON);
  }
}

// GET: Polled by the signage display to fetch the latest message
function doGet(e) {
  const ss = SpreadsheetApp.getActiveSpreadsheet();
  const sheet = ss.getSheetByName(SHEET_NAME);
  
  if (!sheet || sheet.getLastRow() < 2) {
    return ContentService.createTextOutput(
      JSON.stringify({ message: null })
    ).setMimeType(ContentService.MimeType.JSON);
  }

  const lastRow = sheet.getLastRow();
  const row = sheet.getRange(lastRow, 1, 1, 7).getValues()[0];

  const payload = {
    id: row[0],
    timestamp: row[1],
    title: row[2],
    body: row[3],
    type: row[4],
    duration: row[5],
    sound: row[6] || 'none'
  };

  return ContentService.createTextOutput(
    JSON.stringify({ message: payload })
  ).setMimeType(ContentService.MimeType.JSON);
}