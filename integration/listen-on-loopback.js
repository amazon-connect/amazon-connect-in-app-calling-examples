//  Copyright Amazon.com, Inc. or its affiliates. All Rights Reserved.
//  SPDX-License-Identifier: MIT-0

// Loaded into the API server of the multi-user sample with "node --require". The server calls
// listen(port) without a host, which accepts connections from the whole network. While the tests
// run it holds AWS credentials, so this makes such a call listen on 127.0.0.1 only.
const net = require('net');

const listen = net.Server.prototype.listen;

net.Server.prototype.listen = function (...args) {
  if (typeof args[0] === 'number' && typeof args[1] !== 'string') {
    args.splice(1, 0, '127.0.0.1');
  }
  return listen.apply(this, args);
};
