import { Acl, RestApi } from '@servicenow/sdk/core'

const navigationAccess = Acl({
    $id: Now.ID['navigation-access'],
    name: 'x_sample_luxassess.navigation',
    type: 'rest_endpoint',
    operation: 'execute',
    roles: ['sp_admin'],
})

RestApi({
    $id: Now.ID['navigation-api'],
    name: 'Lux approved navigation',
    serviceId: 'navigation',
    active: true,
    enforceAcl: [navigationAccess],
    routes: [{
        $id: Now.ID['navigation-health'],
        name: 'Read visible portal health',
        method: 'GET',
        path: '/health',
        active: true,
        authentication: true,
        authorization: true,
        enforceAcl: [navigationAccess],
        script: Now.include('./health.js'),
    }, {
        $id: Now.ID['navigation-read'],
        name: 'Read published portal references',
        method: 'GET',
        path: '/published',
        active: true,
        authentication: true,
        authorization: true,
        enforceAcl: [navigationAccess],
        script: `(function(request, response) {
            response.setHeader('Cache-Control', 'private, no-store');
            if (!gs.hasRole('sp_admin')) {
                response.setStatus(403);
                return;
            }
            var id = String(request.queryParams.portal);
            var portal = new GlideRecordSecure('sp_portal');
            if (!/^[a-f0-9]{32}$/.test(id) || !portal.get(id) || !portal.canRead()) {
                response.setStatus(404);
                return;
            }
            var row = new GlideRecord('x_sample_luxassess_snapshot');
            var raw = row.get('portal_id', id) && row.getValue('payload');
            if (!raw) {
                response.setStatus(204);
                return;
            }
            var data = JSON.parse(raw);
            if (data.portal !== id || data.suffix !== portal.getValue('url_suffix') ||
                data.instance !== gs.getProperty('instance_name') ||
                !(Date.parse(data.expires) > Date.now())) {
                response.setStatus(204);
                return;
            }
            if (!data.menu) {
                response.setBody({noMenu:true, generated:data.generated});
                return;
            }
            var widget = new GlideRecordSecure('sp_widget');
            if (data.widget && (!widget.get(data.widget) || !widget.canRead())) {
                response.setStatus(204);
                return;
            }
            if (!data.widget) {
                response.setBody({emptyShell:true, generated:data.generated});
                return;
            }
            var restricted = false;
            data.items.forEach(function(item) {
                item.links = item.links.filter(function(link) {
                    var page = new GlideRecordSecure('sp_page');
                    var visible = page.get(link.kind === 'page' ? 'sys_id' : 'id', link.value) && page.canRead();
                    if (!visible) restricted = true;
                    return visible;
                });
            });
            response.setBody({restricted:restricted, map: {suffix:data.suffix, generated:data.generated,
                menu:data.menu, widget:data.widget, items:data.items}});
        })(request, response);`,
    }],
})
