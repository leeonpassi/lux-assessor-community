(function health(request, response) {
    response.setHeader('Cache-Control', 'private, no-store');
    if (!gs.hasRole('sp_admin')) {
        response.setStatus(403);
        return;
    }
    var now = Date.now(), instance = gs.getProperty('instance_name');
    var entries = [], visible = {};
    var portal = new GlideRecordSecure('sp_portal');
    portal.query();
    while (portal.next()) {
        if (!portal.canRead() || !portal.getValue('url_suffix')) continue;
        var entry = {
            id:portal.getUniqueValue(), suffix:portal.getValue('url_suffix'),
            title:portal.getValue('title'), state:'missing', failed:null, generated:null
        };
        entries.push(entry);
        visible[entry.id] = entry;
    }
    // Filter against the caller's inventory before inspecting any payload.
    var row = new GlideRecord('x_sample_luxassess_snapshot');
    row.query();
    while (row.next()) {
        var current = visible[row.getValue('portal_id')];
        if (!current) continue;
        current.failed = row.getValue('failed_at') || null;
        var raw = row.getValue('payload');
        if (!raw) continue;
        try {
            var data = JSON.parse(raw);
            if (data.portal !== current.id || data.instance !== instance ||
                data.suffix !== current.suffix || !(Date.parse(data.generated) <= now) ||
                !(Date.parse(data.expires) > Date.parse(data.generated)) ||
                !Array.isArray(data.items)) throw Error('invalid snapshot');
            current.generated = data.generated;
            current.state = Date.parse(data.expires) <= now ? 'stale' :
                !data.menu ? 'noMenu' : !data.widget ? 'emptyShell' : 'ready';
        } catch (error) {
            current.state = 'invalid';
        }
    }
    response.setBody({checked:new Date(now).toISOString(), entries:entries});
})(request, response);
