(function refresh() {
    var now = Date.now(), count = 0, failed = 0;
    var instance = gs.getProperty('instance_name');
    function snapshot(p) {
        if (!p.sp_rectangle_menu.canRead()) throw Error('menu access');
        var menu = p.getValue('sp_rectangle_menu');
        var data = {portal:p.getUniqueValue(), suffix:p.getValue('url_suffix'), instance:instance,
            generated:new Date(now).toISOString(), expires:new Date(now + 10800000).toISOString(),
            menu:menu, items:[]};
        if (!menu) return data;
        var shell = new GlideRecordSecure('sp_instance');
        if (!shell.get(menu) || !shell.sp_widget.canRead() || shell.getValue('active') == '0')
            throw Error('unavailable shell');
        data.widget = shell.getValue('sp_widget');
        var item = new GlideRecordSecure('sp_rectangle_menu_item');
        item.addQuery('sp_rectangle_menu', menu);
        item.orderBy('sys_id');
        item.query();
        if (!item.canRead()) throw Error('menu item access');
        while (item.next()) {
            if (item.getValue('active') == '0') continue;
            if (!item.sp_page.canRead() || !item.url.canRead()) throw Error('destination access');
            var links = [], page = item.getValue('sp_page');
            if (page) links.push({kind:'page', value:page});
            var pattern = /(?:\?|&amp;|&)id=([\w-]+)/g, match;
            while ((match = pattern.exec(item.getValue('url') || ''))) {
                if (match[1].length > 120 || links.length >= 50) throw Error('link limit');
                links.push({kind:/^[a-f0-9]{32}$/i.test(match[1]) ? 'page' : 'route', value:match[1]});
            }
            data.items.push({key:item.getUniqueValue(), links:links});
            if (data.items.length > 500) throw Error('item limit');
        }
        return data;
    }
    var p = new GlideRecordSecure('sp_portal');
    p.query();
    while (p.next()) {
        try {
            var row = new GlideRecord('x_sample_luxassess_snapshot');
            var existing = row.get('portal_id', p.getUniqueValue());
            if (!existing) {
                row.initialize();
                row.setValue('portal_id', p.getUniqueValue());
            }
            var payload = JSON.stringify(snapshot(p));
            if (payload.length > 64000) throw Error('payload limit');
            row.setValue('payload', payload);
            row.setValue('failed_at', '');
            if (!(existing ? row.update() : row.insert())) throw Error('save failed');
            count++;
        } catch (e) {
            failed++;
            // Re-read so a failed write never replaces the previous good payload.
            try {
                var failure = new GlideRecord('x_sample_luxassess_snapshot');
                var found = failure.get('portal_id', p.getUniqueValue());
                if (!found) {
                    failure.initialize();
                    failure.setValue('portal_id', p.getUniqueValue());
                }
                failure.setValue('failed_at', new Date(now).toISOString());
                if (!(found ? failure.update() : failure.insert())) throw Error('save failed');
            } catch (storageError) {
                gs.warn('Lux navigation could not record failure for ' + p.getUniqueValue());
            }
            gs.warn('Lux navigation failure ' + p.getUniqueValue() + ' ' + e.message);
        }
    }
    gs.info('Lux navigation refresh saved ' + count + ', failed ' + failed);
})();
