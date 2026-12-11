// Viewer request: map folder URLs to their index.html.
// Based on the AWS example "Add index.html to request URLs without a file name".
async function handler(event) {
  var request = event.request;
  var uri = request.uri;

  if (uri.endsWith('/')) {
    request.uri += 'index.html';
  } else if (!uri.includes('.')) {
    request.uri += '/index.html';
  }

  return request;
}
