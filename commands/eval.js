const util = require('util');
const AsyncFunction = Object.getPrototypeOf(async function() {}).constructor;
const child = require('child_process');
const fs = require('fs/promises');

/** @type {import('../index.js').CommandDefinition} */
module.exports = {
    name: 'eval',
    category: 'operator',
    sDesc: 'Evaluates javascript',
    lDesc: 'Runs any arbitrary javascript inside of the bot',
    work: 'any',
    args: [
        {
            type: 'string',
            name: 'code',
            desc: 'The code to run, of course',
            required: true
        }
    ],
    /**
     * @param {import('discord.js').Message} message
     */
    execute: async (message) => {
        if (message.arguments.code.startsWith('```')) message.arguments.code = message.arguments.code.replace(/^```js|```$/gi, '');
        if (true || message.author.id !== dbs.config.users.owner) {
            const dir = await fs.mkdtempDisposable('workspace');
            const proc = child.exec(`node --max-semi-space-size=1024 --max-old-space-size=512 --permission -e '${message.arguments.code.replaceAll('\'', '\'\\\'\'')}'`, { cwd: dir.path, env: {} });

            let output = '';
            proc.stdout.on('data', chunk => output += chunk);
            proc.stderr.on('data', chunk => output += chunk);

            function finish() {
                clearTimeout(timeout);
                proc.kill('SIGABRT');
                dir.remove();
                output = output.replaceAll('```', '`\\`\\`');
                output = output.replaceAll(imports.client.token, imports.client._censoredToken);
                if (output.length > 1989) output = output.slice(0, 1985) + '...';
                message.reply(output ? '```ansi\n' + output + '```' : 'no output');
            }
            const timeout = setTimeout(finish, 60000);
            proc.on('exit', finish);
            return;
        }
        let output;
        try {
            const res = await new AsyncFunction('message', 'require', message.arguments.code)(message, require);
            output = util.inspect(res, { showHidden: true, colors: true, depth: 0 });
        } catch (err) {
            output = err.stack;
        }
        output = output.replaceAll('```', '`\\`\\`');
        output = output.replaceAll(imports.client.token, imports.client._censoredToken);
        if (output.length > 1989) output = output.slice(0, 1985) + '...';
        message.reply('```ansi\n' + output + '```');
    },
};
