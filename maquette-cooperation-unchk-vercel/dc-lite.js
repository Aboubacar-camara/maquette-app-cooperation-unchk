/* Mini-moteur pour afficher les maquettes interactives en HTML statique (déploiement de démonstration). */
(function () {
  function DCLogic(props) { this.props = props || {}; this.state = {}; }
  DCLogic.prototype.setState = function (o) {
    var next = typeof o === 'function' ? o(this.state) : o;
    this.state = Object.assign({}, this.state, next);
    this.__render && this.__render();
  };
  DCLogic.prototype.forceUpdate = function () { this.__render && this.__render(); };
  window.DCLogic = DCLogic;

  function lookup(scope, path) {
    path = path.trim();
    if (path === 'true') return true;
    if (path === 'false') return false;
    if (/^-?\d+(\.\d+)?$/.test(path)) return parseFloat(path);
    return path.split('.').reduce(function (o, k) { return o == null ? undefined : o[k]; }, scope);
  }
  var HOLE = /\{\{\s*([\w.$]+)\s*\}\}/g;
  var WHOLE = /^\{\{\s*([\w.$]+)\s*\}\}$/;
  function interp(str, scope) {
    return str.replace(HOLE, function (_, p) { var v = lookup(scope, p); return v == null ? '' : String(v); });
  }
  function child(scope, as, item, i) { var s = Object.create(scope); s[as] = item; s.$index = i; return s; }

  function processChildren(parent, scope) {
    Array.prototype.slice.call(parent.childNodes).forEach(function (n) { processNode(n, scope); });
  }
  function processNode(node, scope) {
    if (node.nodeType === 3) {
      if (node.nodeValue.indexOf('{{') >= 0) node.nodeValue = interp(node.nodeValue, scope);
      return;
    }
    if (node.nodeType !== 1) return;
    if (node.tagName === 'TEMPLATE' && (node.hasAttribute('data-for') || node.hasAttribute('data-if'))) {
      var frag = document.createDocumentFragment();
      if (node.hasAttribute('data-for')) {
        var list = lookup(scope, node.getAttribute('data-for')) || [], as = node.getAttribute('data-as');
        list.forEach(function (item, i) {
          var c = node.content.cloneNode(true); var s = child(scope, as, item, i);
          processChildren(c, s); frag.appendChild(c);
        });
      } else if (lookup(scope, node.getAttribute('data-if'))) {
        var c2 = node.content.cloneNode(true); processChildren(c2, scope); frag.appendChild(c2);
      }
      node.parentNode.replaceChild(frag, node);
      return;
    }
    Array.prototype.slice.call(node.attributes).forEach(function (a) {
      var v = a.value;
      if (a.name.indexOf('data-on-') === 0) {
        var m = WHOLE.exec(v); node.removeAttribute(a.name);
        var fn = m && lookup(scope, m[1]);
        if (typeof fn === 'function') {
          var ev = a.name.slice(8);
          if (ev === 'change') {
            var t = (node.getAttribute('type') || '').toLowerCase();
            ev = (node.tagName === 'SELECT' || t === 'checkbox' || t === 'radio' || t === 'file') ? 'change' : 'input';
          }
          node.addEventListener(ev, fn);
        }
        return;
      }
      if (v.indexOf('{{') < 0) return;
      var w = WHOLE.exec(v);
      if (a.name === 'value' && w) { var val = lookup(scope, w[1]); node.removeAttribute('value'); node.value = val == null ? '' : val; node.__v = node.value; return; }
      if (a.name === 'checked' && w) { var ck = !!lookup(scope, w[1]); node.removeAttribute('checked'); node.checked = ck; if (ck) node.setAttribute('checked', ''); return; }
      node.setAttribute(a.name, interp(v, scope));
    });
    if (node.tagName === 'TEMPLATE') return;
    processChildren(node, scope);
  }

  function pathOf(el, root) {
    var p = []; while (el && el !== root) { p.unshift(Array.prototype.indexOf.call(el.parentNode.children, el)); el = el.parentNode; }
    return el === root ? p : null;
  }
  function byPath(root, p) { var el = root; for (var i = 0; i < p.length && el; i++) el = el.children[p[i]]; return el; }

  window.DCLite = {
    mount: function (Cls) {
      var root = document.getElementById('dc-root');
      var tpl = document.getElementById('dc-tpl');
      var comp = new Cls({});
      comp.__render = function () {
        var act = document.activeElement, fp = null, sel = null;
        if (act && root.contains(act)) { fp = pathOf(act, root); try { sel = [act.selectionStart, act.selectionEnd]; } catch (e) {} }
        var scope = comp.renderVals();
        var c = tpl.content.cloneNode(true);
        processChildren(c, scope);
        root.innerHTML = ''; root.appendChild(c);
        if (fp) { var el = byPath(root, fp); if (el && el.focus) { el.focus(); try { if (sel && sel[0] != null) el.setSelectionRange(sel[0], sel[1]); } catch (e) {} } }
      };
      comp.__render();
      if (comp.componentDidMount) comp.componentDidMount();
    }
  };
})();
