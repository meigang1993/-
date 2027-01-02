// 684 REVERT 注入表：纯内存字符串替换，绝不改磁盘文件。
const drop = (key, text) => F => { F[key] = F[key].replace(text, ""); };
const injects = {
};
const expected = {
};
module.exports = injects;
module.exports.expected = expected;
