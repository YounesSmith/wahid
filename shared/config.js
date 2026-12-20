/* Wahid — configuration */
var YF = YF || {};
YF.CONFIG = {
  phoneUrl: 'https://younessmith.github.io/wahid/',
  brokers: [
    'wss://broker.emqx.io:8084/mqtt',
    'wss://broker.hivemq.com:8884/mqtt',
    'wss://test.mosquitto.org:8081/mqtt'
  ],
  topic: 'wahidjeu/'
};
(function () {
  try {
    var q = new URLSearchParams(location.search);
    var b = q.get('broker');
    if (b) YF.CONFIG.brokers = [b].concat(YF.CONFIG.brokers.filter(function (x) { return x !== b; }));
    if (q.get('phone')) YF.CONFIG.phoneUrl = q.get('phone');
  } catch (e) {}
})();
