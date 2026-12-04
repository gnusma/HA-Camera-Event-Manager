// node_modules/@lit/reactive-element/css-tag.js
var e = globalThis, t = e.ShadowRoot && (e.ShadyCSS === void 0 || e.ShadyCSS.nativeShadow) && "adoptedStyleSheets" in Document.prototype && "replace" in CSSStyleSheet.prototype, n = Symbol(), r = /* @__PURE__ */ new WeakMap(), i = class {
	constructor(e, t, r) {
		if (this._$cssResult$ = !0, r !== n) throw Error("CSSResult is not constructable. Use `unsafeCSS` or `css` instead.");
		this.cssText = e, this.t = t;
	}
	get styleSheet() {
		let e = this.o, n = this.t;
		if (t && e === void 0) {
			let t = n !== void 0 && n.length === 1;
			t && (e = r.get(n)), e === void 0 && ((this.o = e = new CSSStyleSheet()).replaceSync(this.cssText), t && r.set(n, e));
		}
		return e;
	}
	toString() {
		return this.cssText;
	}
}, a = (e) => new i(typeof e == "string" ? e : e + "", void 0, n), o = (e, ...t) => new i(e.length === 1 ? e[0] : t.reduce((t, n, r) => t + ((e) => {
	if (!0 === e._$cssResult$) return e.cssText;
	if (typeof e == "number") return e;
	throw Error("Value passed to 'css' function must be a 'css' function result: " + e + ". Use 'unsafeCSS' to pass non-literal values, but take care to ensure page security.");
})(n) + e[r + 1], e[0]), e, n), s = (n, r) => {
	if (t) n.adoptedStyleSheets = r.map((e) => e instanceof CSSStyleSheet ? e : e.styleSheet);
	else for (let t of r) {
		let r = document.createElement("style"), i = e.litNonce;
		i !== void 0 && r.setAttribute("nonce", i), r.textContent = t.cssText, n.appendChild(r);
	}
}, c = t ? (e) => e : (e) => e instanceof CSSStyleSheet ? ((e) => {
	let t = "";
	for (let n of e.cssRules) t += n.cssText;
	return a(t);
})(e) : e, { is: l, defineProperty: u, getOwnPropertyDescriptor: d, getOwnPropertyNames: f, getOwnPropertySymbols: p, getPrototypeOf: m } = Object, h = globalThis, ee = h.trustedTypes, te = ee ? ee.emptyScript : "", ne = h.reactiveElementPolyfillSupport, g = (e, t) => e, _ = {
	toAttribute(e, t) {
		switch (t) {
			case Boolean:
				e = e ? te : null;
				break;
			case Object:
			case Array: e = e == null ? e : JSON.stringify(e);
		}
		return e;
	},
	fromAttribute(e, t) {
		let n = e;
		switch (t) {
			case Boolean:
				n = e !== null;
				break;
			case Number:
				n = e === null ? null : Number(e);
				break;
			case Object:
			case Array: try {
				n = JSON.parse(e);
			} catch {
				n = null;
			}
		}
		return n;
	}
}, re = (e, t) => !l(e, t), ie = {
	attribute: !0,
	type: String,
	converter: _,
	reflect: !1,
	useDefault: !1,
	hasChanged: re
};
Symbol.metadata ??= Symbol("metadata"), h.litPropertyMetadata ??= /* @__PURE__ */ new WeakMap();
var v = class extends HTMLElement {
	static addInitializer(e) {
		this._$Ei(), (this.l ??= []).push(e);
	}
	static get observedAttributes() {
		return this.finalize(), this._$Eh && [...this._$Eh.keys()];
	}
	static createProperty(e, t = ie) {
		if (t.state && (t.attribute = !1), this._$Ei(), this.prototype.hasOwnProperty(e) && ((t = Object.create(t)).wrapped = !0), this.elementProperties.set(e, t), !t.noAccessor) {
			let n = Symbol(), r = this.getPropertyDescriptor(e, n, t);
			r !== void 0 && u(this.prototype, e, r);
		}
	}
	static getPropertyDescriptor(e, t, n) {
		let { get: r, set: i } = d(this.prototype, e) ?? {
			get() {
				return this[t];
			},
			set(e) {
				this[t] = e;
			}
		};
		return {
			get: r,
			set(t) {
				let a = r?.call(this);
				i?.call(this, t), this.requestUpdate(e, a, n);
			},
			configurable: !0,
			enumerable: !0
		};
	}
	static getPropertyOptions(e) {
		return this.elementProperties.get(e) ?? ie;
	}
	static _$Ei() {
		if (this.hasOwnProperty(g("elementProperties"))) return;
		let e = m(this);
		e.finalize(), e.l !== void 0 && (this.l = [...e.l]), this.elementProperties = new Map(e.elementProperties);
	}
	static finalize() {
		if (this.hasOwnProperty(g("finalized"))) return;
		if (this.finalized = !0, this._$Ei(), this.hasOwnProperty(g("properties"))) {
			let e = this.properties, t = [...f(e), ...p(e)];
			for (let n of t) this.createProperty(n, e[n]);
		}
		let e = this[Symbol.metadata];
		if (e !== null) {
			let t = litPropertyMetadata.get(e);
			if (t !== void 0) for (let [e, n] of t) this.elementProperties.set(e, n);
		}
		this._$Eh = /* @__PURE__ */ new Map();
		for (let [e, t] of this.elementProperties) {
			let n = this._$Eu(e, t);
			n !== void 0 && this._$Eh.set(n, e);
		}
		this.elementStyles = this.finalizeStyles(this.styles);
	}
	static finalizeStyles(e) {
		let t = [];
		if (Array.isArray(e)) {
			let n = new Set(e.flat(1 / 0).reverse());
			for (let e of n) t.unshift(c(e));
		} else e !== void 0 && t.push(c(e));
		return t;
	}
	static _$Eu(e, t) {
		let n = t.attribute;
		return !1 === n ? void 0 : typeof n == "string" ? n : typeof e == "string" ? e.toLowerCase() : void 0;
	}
	constructor() {
		super(), this._$Ep = void 0, this.isUpdatePending = !1, this.hasUpdated = !1, this._$Em = null, this._$Ev();
	}
	_$Ev() {
		this._$ES = new Promise((e) => this.enableUpdating = e), this._$AL = /* @__PURE__ */ new Map(), this._$E_(), this.requestUpdate(), this.constructor.l?.forEach((e) => e(this));
	}
	addController(e) {
		(this._$EO ??= /* @__PURE__ */ new Set()).add(e), this.renderRoot !== void 0 && this.isConnected && e.hostConnected?.();
	}
	removeController(e) {
		this._$EO?.delete(e);
	}
	_$E_() {
		let e = /* @__PURE__ */ new Map(), t = this.constructor.elementProperties;
		for (let n of t.keys()) this.hasOwnProperty(n) && (e.set(n, this[n]), delete this[n]);
		e.size > 0 && (this._$Ep = e);
	}
	createRenderRoot() {
		let e = this.shadowRoot ?? this.attachShadow(this.constructor.shadowRootOptions);
		return s(e, this.constructor.elementStyles), e;
	}
	connectedCallback() {
		this.renderRoot ??= this.createRenderRoot(), this.enableUpdating(!0), this._$EO?.forEach((e) => e.hostConnected?.());
	}
	enableUpdating(e) {}
	disconnectedCallback() {
		this._$EO?.forEach((e) => e.hostDisconnected?.());
	}
	attributeChangedCallback(e, t, n) {
		this._$AK(e, n);
	}
	_$ET(e, t) {
		let n = this.constructor.elementProperties.get(e), r = this.constructor._$Eu(e, n);
		if (r !== void 0 && !0 === n.reflect) {
			let i = (n.converter?.toAttribute === void 0 ? _ : n.converter).toAttribute(t, n.type);
			this._$Em = e, i == null ? this.removeAttribute(r) : this.setAttribute(r, i), this._$Em = null;
		}
	}
	_$AK(e, t) {
		let n = this.constructor, r = n._$Eh.get(e);
		if (r !== void 0 && this._$Em !== r) {
			let e = n.getPropertyOptions(r), i = typeof e.converter == "function" ? { fromAttribute: e.converter } : e.converter?.fromAttribute === void 0 ? _ : e.converter;
			this._$Em = r;
			let a = i.fromAttribute(t, e.type);
			this[r] = a ?? this._$Ej?.get(r) ?? a, this._$Em = null;
		}
	}
	requestUpdate(e, t, n, r = !1, i) {
		if (e !== void 0) {
			let a = this.constructor;
			if (!1 === r && (i = this[e]), n ??= a.getPropertyOptions(e), !((n.hasChanged ?? re)(i, t) || n.useDefault && n.reflect && i === this._$Ej?.get(e) && !this.hasAttribute(a._$Eu(e, n)))) return;
			this.C(e, t, n);
		}
		!1 === this.isUpdatePending && (this._$ES = this._$EP());
	}
	C(e, t, { useDefault: n, reflect: r, wrapped: i }, a) {
		n && !(this._$Ej ??= /* @__PURE__ */ new Map()).has(e) && (this._$Ej.set(e, a ?? t ?? this[e]), !0 !== i || a !== void 0) || (this._$AL.has(e) || (this.hasUpdated || n || (t = void 0), this._$AL.set(e, t)), !0 === r && this._$Em !== e && (this._$Eq ??= /* @__PURE__ */ new Set()).add(e));
	}
	async _$EP() {
		this.isUpdatePending = !0;
		try {
			await this._$ES;
		} catch (e) {
			Promise.reject(e);
		}
		let e = this.scheduleUpdate();
		return e != null && await e, !this.isUpdatePending;
	}
	scheduleUpdate() {
		return this.performUpdate();
	}
	performUpdate() {
		if (!this.isUpdatePending) return;
		if (!this.hasUpdated) {
			if (this.renderRoot ??= this.createRenderRoot(), this._$Ep) {
				for (let [e, t] of this._$Ep) this[e] = t;
				this._$Ep = void 0;
			}
			let e = this.constructor.elementProperties;
			if (e.size > 0) for (let [t, n] of e) {
				let { wrapped: e } = n, r = this[t];
				!0 !== e || this._$AL.has(t) || r === void 0 || this.C(t, void 0, n, r);
			}
		}
		let e = !1, t = this._$AL;
		try {
			e = this.shouldUpdate(t), e ? (this.willUpdate(t), this._$EO?.forEach((e) => e.hostUpdate?.()), this.update(t)) : this._$EM();
		} catch (t) {
			throw e = !1, this._$EM(), t;
		}
		e && this._$AE(t);
	}
	willUpdate(e) {}
	_$AE(e) {
		this._$EO?.forEach((e) => e.hostUpdated?.()), this.hasUpdated || (this.hasUpdated = !0, this.firstUpdated(e)), this.updated(e);
	}
	_$EM() {
		this._$AL = /* @__PURE__ */ new Map(), this.isUpdatePending = !1;
	}
	get updateComplete() {
		return this.getUpdateComplete();
	}
	getUpdateComplete() {
		return this._$ES;
	}
	shouldUpdate(e) {
		return !0;
	}
	update(e) {
		this._$Eq &&= this._$Eq.forEach((e) => this._$ET(e, this[e])), this._$EM();
	}
	updated(e) {}
	firstUpdated(e) {}
};
v.elementStyles = [], v.shadowRootOptions = { mode: "open" }, v[g("elementProperties")] = /* @__PURE__ */ new Map(), v[g("finalized")] = /* @__PURE__ */ new Map(), ne?.({ ReactiveElement: v }), (h.reactiveElementVersions ??= []).push("2.1.2");
// node_modules/lit-html/lit-html.js
var y = globalThis, ae = (e) => e, b = y.trustedTypes, oe = b ? b.createPolicy("lit-html", { createHTML: (e) => e }) : void 0, x = "$lit$", S = `lit$${Math.random().toFixed(9).slice(2)}$`, C = "?" + S, se = `<${C}>`, w = document, T = () => w.createComment(""), E = (e) => e === null || typeof e != "object" && typeof e != "function", D = Array.isArray, ce = (e) => D(e) || typeof e?.[Symbol.iterator] == "function", O = "[ 	\n\f\r]", k = /<(?:(!--|\/[^a-zA-Z])|(\/?[a-zA-Z][^>\s]*)|(\/?$))/g, le = /-->/g, ue = />/g, A = RegExp(`>|${O}(?:([^\\s"'>=/]+)(${O}*=${O}*(?:[^ \t\n\f\r"'\`<>=]|("|')|))|$)`, "g"), de = /'/g, fe = /"/g, pe = /^(?:script|style|textarea|title)$/i, j = ((e) => (t, ...n) => ({
	_$litType$: e,
	strings: t,
	values: n
}))(1), M = Symbol.for("lit-noChange"), N = Symbol.for("lit-nothing"), P = /* @__PURE__ */ new WeakMap(), F = w.createTreeWalker(w, 129);
function me(e, t) {
	if (!D(e) || !e.hasOwnProperty("raw")) throw Error("invalid template strings array");
	return oe === void 0 ? t : oe.createHTML(t);
}
var he = (e, t) => {
	let n = e.length - 1, r = [], i, a = t === 2 ? "<svg>" : t === 3 ? "<math>" : "", o = k;
	for (let t = 0; t < n; t++) {
		let n = e[t], s, c, l = -1, u = 0;
		for (; u < n.length && (o.lastIndex = u, c = o.exec(n), c !== null);) u = o.lastIndex, o === k ? c[1] === "!--" ? o = le : c[1] === void 0 ? c[2] === void 0 ? c[3] !== void 0 && (o = A) : (pe.test(c[2]) && (i = RegExp("</" + c[2], "g")), o = A) : o = ue : o === A ? c[0] === ">" ? (o = i ?? k, l = -1) : c[1] === void 0 ? l = -2 : (l = o.lastIndex - c[2].length, s = c[1], o = c[3] === void 0 ? A : c[3] === "\"" ? fe : de) : o === fe || o === de ? o = A : o === le || o === ue ? o = k : (o = A, i = void 0);
		let d = o === A && e[t + 1].startsWith("/>") ? " " : "";
		a += o === k ? n + se : l >= 0 ? (r.push(s), n.slice(0, l) + x + n.slice(l) + S + d) : n + S + (l === -2 ? t : d);
	}
	return [me(e, a + (e[n] || "<?>") + (t === 2 ? "</svg>" : t === 3 ? "</math>" : "")), r];
}, I = class e {
	constructor({ strings: t, _$litType$: n }, r) {
		let i;
		this.parts = [];
		let a = 0, o = 0, s = t.length - 1, c = this.parts, [l, u] = he(t, n);
		if (this.el = e.createElement(l, r), F.currentNode = this.el.content, n === 2 || n === 3) {
			let e = this.el.content.firstChild;
			e.replaceWith(...e.childNodes);
		}
		for (; (i = F.nextNode()) !== null && c.length < s;) {
			if (i.nodeType === 1) {
				if (i.hasAttributes()) for (let e of i.getAttributeNames()) if (e.endsWith(x)) {
					let t = u[o++], n = i.getAttribute(e).split(S), r = /([.?@])?(.*)/.exec(t);
					c.push({
						type: 1,
						index: a,
						name: r[2],
						strings: n,
						ctor: r[1] === "." ? ge : r[1] === "?" ? _e : r[1] === "@" ? ve : B
					}), i.removeAttribute(e);
				} else e.startsWith(S) && (c.push({
					type: 6,
					index: a
				}), i.removeAttribute(e));
				if (pe.test(i.tagName)) {
					let e = i.textContent.split(S), t = e.length - 1;
					if (t > 0) {
						i.textContent = b ? b.emptyScript : "";
						for (let n = 0; n < t; n++) i.append(e[n], T()), F.nextNode(), c.push({
							type: 2,
							index: ++a
						});
						i.append(e[t], T());
					}
				}
			} else if (i.nodeType === 8) {
				if (i.data === C) c.push({
					type: 2,
					index: a
				});
				else {
					let e = -1;
					for (; (e = i.data.indexOf(S, e + 1)) !== -1;) c.push({
						type: 7,
						index: a
					}), e += S.length - 1;
				}
			}
			a++;
		}
	}
	static createElement(e, t) {
		let n = w.createElement("template");
		return n.innerHTML = e, n;
	}
};
function L(e, t, n = e, r) {
	if (t === M) return t;
	let i = r === void 0 ? n._$Cl : n._$Co?.[r], a = E(t) ? void 0 : t._$litDirective$;
	return i?.constructor !== a && (i?._$AO?.(!1), a === void 0 ? i = void 0 : (i = new a(e), i._$AT(e, n, r)), r === void 0 ? n._$Cl = i : (n._$Co ??= [])[r] = i), i !== void 0 && (t = L(e, i._$AS(e, t.values), i, r)), t;
}
var R = class {
	constructor(e, t) {
		this._$AV = [], this._$AN = void 0, this._$AD = e, this._$AM = t;
	}
	get parentNode() {
		return this._$AM.parentNode;
	}
	get _$AU() {
		return this._$AM._$AU;
	}
	u(e) {
		let { el: { content: t }, parts: n } = this._$AD, r = (e?.creationScope ?? w).importNode(t, !0);
		F.currentNode = r;
		let i = F.nextNode(), a = 0, o = 0, s = n[0];
		for (; s !== void 0;) {
			if (a === s.index) {
				let t;
				s.type === 2 ? t = new z(i, i.nextSibling, this, e) : s.type === 1 ? t = new s.ctor(i, s.name, s.strings, this, e) : s.type === 6 && (t = new ye(i, this, e)), this._$AV.push(t), s = n[++o];
			}
			a !== s?.index && (i = F.nextNode(), a++);
		}
		return F.currentNode = w, r;
	}
	p(e) {
		let t = 0;
		for (let n of this._$AV) n !== void 0 && (n.strings === void 0 ? n._$AI(e[t]) : (n._$AI(e, n, t), t += n.strings.length - 2)), t++;
	}
}, z = class e {
	get _$AU() {
		return this._$AM?._$AU ?? this._$Cv;
	}
	constructor(e, t, n, r) {
		this.type = 2, this._$AH = N, this._$AN = void 0, this._$AA = e, this._$AB = t, this._$AM = n, this.options = r, this._$Cv = r?.isConnected ?? !0;
	}
	get parentNode() {
		let e = this._$AA.parentNode, t = this._$AM;
		return t !== void 0 && e?.nodeType === 11 && (e = t.parentNode), e;
	}
	get startNode() {
		return this._$AA;
	}
	get endNode() {
		return this._$AB;
	}
	_$AI(e, t = this) {
		e = L(this, e, t), E(e) ? e === N || e == null || e === "" ? (this._$AH !== N && this._$AR(), this._$AH = N) : e !== this._$AH && e !== M && this._(e) : e._$litType$ === void 0 ? e.nodeType === void 0 ? ce(e) ? this.k(e) : this._(e) : this.T(e) : this.$(e);
	}
	O(e) {
		return this._$AA.parentNode.insertBefore(e, this._$AB);
	}
	T(e) {
		this._$AH !== e && (this._$AR(), this._$AH = this.O(e));
	}
	_(e) {
		this._$AH !== N && E(this._$AH) ? this._$AA.nextSibling.data = e : this.T(w.createTextNode(e)), this._$AH = e;
	}
	$(e) {
		let { values: t, _$litType$: n } = e, r = typeof n == "number" ? this._$AC(e) : (n.el === void 0 && (n.el = I.createElement(me(n.h, n.h[0]), this.options)), n);
		if (this._$AH?._$AD === r) this._$AH.p(t);
		else {
			let e = new R(r, this), n = e.u(this.options);
			e.p(t), this.T(n), this._$AH = e;
		}
	}
	_$AC(e) {
		let t = P.get(e.strings);
		return t === void 0 && P.set(e.strings, t = new I(e)), t;
	}
	k(t) {
		D(this._$AH) || (this._$AH = [], this._$AR());
		let n = this._$AH, r, i = 0;
		for (let a of t) i === n.length ? n.push(r = new e(this.O(T()), this.O(T()), this, this.options)) : r = n[i], r._$AI(a), i++;
		i < n.length && (this._$AR(r && r._$AB.nextSibling, i), n.length = i);
	}
	_$AR(e = this._$AA.nextSibling, t) {
		for (this._$AP?.(!1, !0, t); e !== this._$AB;) {
			let t = ae(e).nextSibling;
			ae(e).remove(), e = t;
		}
	}
	setConnected(e) {
		this._$AM === void 0 && (this._$Cv = e, this._$AP?.(e));
	}
}, B = class {
	get tagName() {
		return this.element.tagName;
	}
	get _$AU() {
		return this._$AM._$AU;
	}
	constructor(e, t, n, r, i) {
		this.type = 1, this._$AH = N, this._$AN = void 0, this.element = e, this.name = t, this._$AM = r, this.options = i, n.length > 2 || n[0] !== "" || n[1] !== "" ? (this._$AH = Array(n.length - 1).fill(/* @__PURE__ */ new String()), this.strings = n) : this._$AH = N;
	}
	_$AI(e, t = this, n, r) {
		let i = this.strings, a = !1;
		if (i === void 0) e = L(this, e, t, 0), a = !E(e) || e !== this._$AH && e !== M, a && (this._$AH = e);
		else {
			let r = e, o, s;
			for (e = i[0], o = 0; o < i.length - 1; o++) s = L(this, r[n + o], t, o), s === M && (s = this._$AH[o]), a ||= !E(s) || s !== this._$AH[o], s === N ? e = N : e !== N && (e += (s ?? "") + i[o + 1]), this._$AH[o] = s;
		}
		a && !r && this.j(e);
	}
	j(e) {
		e === N ? this.element.removeAttribute(this.name) : this.element.setAttribute(this.name, e ?? "");
	}
}, ge = class extends B {
	constructor() {
		super(...arguments), this.type = 3;
	}
	j(e) {
		this.element[this.name] = e === N ? void 0 : e;
	}
}, _e = class extends B {
	constructor() {
		super(...arguments), this.type = 4;
	}
	j(e) {
		this.element.toggleAttribute(this.name, !!e && e !== N);
	}
}, ve = class extends B {
	constructor(e, t, n, r, i) {
		super(e, t, n, r, i), this.type = 5;
	}
	_$AI(e, t = this) {
		if ((e = L(this, e, t, 0) ?? N) === M) return;
		let n = this._$AH, r = e === N && n !== N || e.capture !== n.capture || e.once !== n.once || e.passive !== n.passive, i = e !== N && (n === N || r);
		r && this.element.removeEventListener(this.name, this, n), i && this.element.addEventListener(this.name, this, e), this._$AH = e;
	}
	handleEvent(e) {
		typeof this._$AH == "function" ? this._$AH.call(this.options?.host ?? this.element, e) : this._$AH.handleEvent(e);
	}
}, ye = class {
	constructor(e, t, n) {
		this.element = e, this.type = 6, this._$AN = void 0, this._$AM = t, this.options = n;
	}
	get _$AU() {
		return this._$AM._$AU;
	}
	_$AI(e) {
		L(this, e);
	}
}, be = {
	M: x,
	P: S,
	A: C,
	C: 1,
	L: he,
	R,
	D: ce,
	V: L,
	I: z,
	H: B,
	N: _e,
	U: ve,
	B: ge,
	F: ye
};
(0, y.litHtmlPolyfillSupport)?.(I, z), (y.litHtmlVersions ??= []).push("3.3.3");
var xe = (e, t, n) => {
	let r = n?.renderBefore ?? t, i = r._$litPart$;
	if (i === void 0) {
		let e = n?.renderBefore ?? null;
		r._$litPart$ = i = new z(t.insertBefore(T(), e), e, void 0, n ?? {});
	}
	return i._$AI(e), i;
}, V = globalThis, H = class extends v {
	constructor() {
		super(...arguments), this.renderOptions = { host: this }, this._$Do = void 0;
	}
	createRenderRoot() {
		let e = super.createRenderRoot();
		return this.renderOptions.renderBefore ??= e.firstChild, e;
	}
	update(e) {
		let t = this.render();
		this.hasUpdated || (this.renderOptions.isConnected = this.isConnected), super.update(e), this._$Do = xe(t, this.renderRoot, this.renderOptions);
	}
	connectedCallback() {
		super.connectedCallback(), this._$Do?.setConnected(!0);
	}
	disconnectedCallback() {
		super.disconnectedCallback(), this._$Do?.setConnected(!1);
	}
	render() {
		return M;
	}
};
H._$litElement$ = !0, H.finalized = !0, V.litElementHydrateSupport?.({ LitElement: H }), (0, V.litElementPolyfillSupport)?.({ LitElement: H }), (V.litElementVersions ??= []).push("4.2.2");
// src/styles.ts
var U = o`
  :host { font-family: var(--paper-font-body1_-_font-family, Arial, sans-serif); color: var(--primary-text-color, #212121); }
  * { box-sizing: border-box; }
  h1, h2, h3 { font-family: inherit; } h2 { font-size: 21px; } h3 { font-size: 17px; }
  p, li { line-height: 1.5; } a { color: var(--primary-color, #007fa8); }
  button, input, select, textarea { font: inherit; color: inherit; }
  button, .action { cursor: pointer; min-height: 44px; padding: 10px 14px; border: 1px solid var(--divider-color, #bbb); border-radius: 6px; background: var(--card-background-color, white); }
  button:disabled { opacity: .6; cursor: not-allowed; }
  button ha-icon, .action ha-icon, nav a ha-icon { --mdc-icon-size: 18px; vertical-align: middle; margin-inline-end: 6px; }
  button.primary, .action { color: var(--primary-color, #007fa8); }
  button:focus-visible, a:focus-visible, input:focus-visible, select:focus-visible, textarea:focus-visible { outline: 3px solid var(--primary-color, #007fa8); outline-offset: 3px; }
  label.field { display: flex; flex-direction: column; gap: 7px; margin-block: 14px; min-width: 0; }
  label.check { display: flex; gap: 10px; align-items: flex-start; margin-block: 10px; min-height: 30px; }
  label.check input { margin-top: 5px; }
  input:not([type=checkbox]), select, textarea { width: 100%; padding: 10px; background: var(--card-background-color, white); border: 1px solid var(--divider-color, #bbb); border-radius: 5px; min-height: 44px; }
  textarea { min-height: 85px; resize: vertical; }
  section, article.card, fieldset { background: var(--card-background-color, white); border: 1px solid var(--divider-color, #ddd); border-radius: var(--ha-card-border-radius, 12px); padding: 20px; margin-block: 16px; min-width: 0; }
  fieldset legend { font-weight: bold; padding-inline: 8px; }
  .muted, small { color: var(--secondary-text-color, #666); }
  .notice { padding: 12px 16px; background: var(--secondary-background-color, #eee); border-left: 4px solid var(--primary-color, #03a9f4); border-radius: 4px; }
  .error { border-left-color: var(--error-color, #db4437); }
  .badge { display: inline-block; padding: 3px 8px; margin: 3px; border: 1px solid var(--divider-color, #bbb); border-radius: 16px; font-size: 13px; }
  .row, .buttons { display: flex; gap: 10px; flex-wrap: wrap; align-items: center; }
  .grid { display: grid; grid-template-columns: repeat(auto-fit, minmax(min(100%, 240px), 1fr)); gap: 12px; }
  .entity { border-bottom: 1px solid var(--divider-color, #ddd); padding-block: 10px; overflow-wrap: anywhere; }
  .entity:last-child { border-bottom: 0; }
  pre { font-size: 12px; white-space: pre-wrap; overflow-wrap: anywhere; max-height: 250px; overflow: auto; }
  summary { cursor: pointer; min-height: 32px; } dl { display: grid; grid-template-columns: minmax(100px, 1fr) 2fr; gap: 10px; } dd { margin: 0; overflow-wrap: anywhere; }
  @media(max-width:600px) { section, article.card, fieldset { padding: 14px; } dl { grid-template-columns: 1fr; } }
`, W = (e) => j`<ha-icon icon=${`mdi:${e}`} aria-hidden="true"></ha-icon>`;
// src/types.ts
function Se(e) {
	if (!e || typeof e != "object") return !1;
	let t = e;
	return t.schema_version === 1 && typeof t.integration_version == "string" && typeof t.milestone == "string" && t.monitoring_available === !0;
}
// src/domain.ts
var Ce = () => ({
	sleep: [],
	battery: [],
	charging: [],
	solar: [],
	stale_seconds: 86400,
	warning: 30,
	critical: 15
}), G = [
	"General",
	"Cameras",
	"Related Entities",
	"Triggers",
	"Conditions",
	"Capture",
	"Storage",
	"Notifications",
	"Health",
	"Additional Actions",
	"Test & Validation",
	"Review & Activate"
], we = [
	"Custom",
	"Single Camera Security",
	"Entrance/Doorbell",
	"Perimeter Group",
	"Garage Security",
	"Technical Monitoring"
], K = (e) => ({
	id: e.id,
	entity_id: e.entity_id
});
function Te(e, t) {
	let n = e.entities.filter((e) => t.includes(e.id)), r = new Set(n.map((e) => e.device_id).filter(Boolean)), i = e.devices.filter((e) => r.has(e.id)), a = e.entities.filter((e) => e.device_id && r.has(e.device_id)), o = [], s = new Set(n.map((e) => e.area_id).filter(Boolean)), c = new Set(n.flatMap((e) => e.labels)), l = new Set(i.flatMap((e) => e.config_entries));
	for (let n of e.entities) {
		if (a.some((e) => e.id === n.id) || t.includes(n.id)) continue;
		let u = e.devices.find((e) => e.id === n.device_id), d = [];
		i.some((e) => e.via_device_id && e.via_device_id === n.device_id) && d.push("Parent device"), u?.via_device_id && r.has(u.via_device_id) && d.push("Child device"), ((u?.config_entries ?? []).some((e) => l.has(e)) || n.config_entry_id && l.has(n.config_entry_id)) && d.push("Shared integration entry"), n.area_id && s.has(n.area_id) && d.push("Same area"), n.labels.some((e) => c.has(e)) && d.push("Shared label"), d.length && o.push({
			entity: n,
			provenance: d
		});
	}
	return {
		same: a,
		suggestions: o
	};
}
function q(e, t) {
	return t.frame_override ? t.frame_override : t.power === "battery" || t.power === "solar" ? 1 : e.capture.frames;
}
// node_modules/lit-html/directive.js
var Ee = {
	ATTRIBUTE: 1,
	CHILD: 2,
	PROPERTY: 3,
	BOOLEAN_ATTRIBUTE: 4,
	EVENT: 5,
	ELEMENT: 6
}, De = (e) => (...t) => ({
	_$litDirective$: e,
	values: t
}), Oe = class {
	constructor(e) {}
	get _$AU() {
		return this._$AM._$AU;
	}
	_$AT(e, t, n) {
		this._$Ct = e, this._$AM = t, this._$Ci = n;
	}
	_$AS(e, t) {
		return this.update(e, t);
	}
	update(e, t) {
		return this.render(...t);
	}
}, { I: ke } = be, Ae = (e) => e, je = () => document.createComment(""), J = (e, t, n) => {
	let r = e._$AA.parentNode, i = t === void 0 ? e._$AB : t._$AA;
	if (n === void 0) n = new ke(r.insertBefore(je(), i), r.insertBefore(je(), i), e, e.options);
	else {
		let t = n._$AB.nextSibling, a = n._$AM, o = a !== e;
		if (o) {
			let t;
			n._$AQ?.(e), n._$AM = e, n._$AP !== void 0 && (t = e._$AU) !== a._$AU && n._$AP(t);
		}
		if (t !== i || o) {
			let e = n._$AA;
			for (; e !== t;) {
				let t = Ae(e).nextSibling;
				Ae(r).insertBefore(e, i), e = t;
			}
		}
	}
	return n;
}, Y = (e, t, n = e) => (e._$AI(t, n), e), Me = {}, Ne = (e, t = Me) => e._$AH = t, Pe = (e) => e._$AH, X = (e) => {
	e._$AR(), e._$AA.remove();
}, Fe = (e, t, n) => {
	let r = /* @__PURE__ */ new Map();
	for (let i = t; i <= n; i++) r.set(e[i], i);
	return r;
}, Z = De(class extends Oe {
	constructor(e) {
		if (super(e), e.type !== Ee.CHILD) throw Error("repeat() can only be used in text expressions");
	}
	dt(e, t, n) {
		let r;
		n === void 0 ? n = t : t !== void 0 && (r = t);
		let i = [], a = [], o = 0;
		for (let t of e) i[o] = r ? r(t, o) : o, a[o] = n(t, o), o++;
		return {
			values: a,
			keys: i
		};
	}
	render(e, t, n) {
		return this.dt(e, t, n).values;
	}
	update(e, [t, n, r]) {
		let i = Pe(e), { values: a, keys: o } = this.dt(t, n, r);
		if (!Array.isArray(i)) return this.ut = o, a;
		let s = this.ut ??= [], c = [], l, u, d = 0, f = i.length - 1, p = 0, m = a.length - 1;
		for (; d <= f && p <= m;) if (i[d] === null) d++;
		else if (i[f] === null) f--;
		else if (s[d] === o[p]) c[p] = Y(i[d], a[p]), d++, p++;
		else if (s[f] === o[m]) c[m] = Y(i[f], a[m]), f--, m--;
		else if (s[d] === o[m]) c[m] = Y(i[d], a[m]), J(e, c[m + 1], i[d]), d++, m--;
		else if (s[f] === o[p]) c[p] = Y(i[f], a[p]), J(e, i[d], i[f]), f--, p++;
		else if (l === void 0 && (l = Fe(o, p, m), u = Fe(s, d, f)), l.has(s[d])) {
			if (l.has(s[f])) {
				let t = u.get(o[p]), n = t === void 0 ? null : i[t];
				if (n === null) {
					let t = J(e, i[d]);
					Y(t, a[p]), c[p] = t;
				} else c[p] = Y(n, a[p]), J(e, i[d], n), i[t] = null;
				p++;
			} else X(i[f]), f--;
		} else X(i[d]), d++;
		for (; p <= m;) {
			let t = J(e, c[m + 1]);
			Y(t, a[p]), c[p++] = t;
		}
		for (; d <= f;) {
			let e = i[d++];
			e !== null && X(e);
		}
		return this.ut = o, Ne(e, c), M;
	}
}), Ie = class extends H {
	constructor(...e) {
		super(...e), this.blocked = !1, this._jpeg = "", this._message = "", this._loading = !1, this._request = 0;
	}
	static {
		this.properties = {
			entity: { attribute: !1 },
			api: { attribute: !1 },
			blocked: { type: Boolean },
			_jpeg: { state: !0 },
			_loading: { state: !0 },
			_message: { state: !0 }
		};
	}
	static {
		this.styles = [U, o`
    :host { display: block; margin-block: 4px 10px; }
    img { display: block; width: 144px; height: 96px; object-fit: contain; margin-block: 8px; border-radius: 6px; background: var(--secondary-background-color, #eee); }
  `];
	}
	willUpdate(e) {
		let t = e.get("entity");
		e.has("entity") && (t?.id !== this.entity.id || t?.entity_id !== this.entity.entity_id) && this.reset();
	}
	disconnectedCallback() {
		super.disconnectedCallback(), this.reset();
	}
	reset() {
		this._request++, this._jpeg = "", this._message = "", this._loading = !1;
	}
	get unavailable() {
		return this.blocked || !!this.entity.disabled || !this.entity.state || [
			"off",
			"unavailable",
			"unknown"
		].includes(this.entity.state);
	}
	async load() {
		if (!this.api || this.unavailable || this._loading || !window.confirm(`Confirm that ${this.entity.name} is mains-powered and locally connected. Request one still image from ${this.entity.entity_id}?`)) return;
		let e = ++this._request;
		this._loading = !0, this._message = "Loading still…";
		try {
			let { jpeg: t } = await this.api("camera_preview", "POST", {
				camera: K(this.entity),
				confirmed_local_mains: !0
			});
			e === this._request && (this._jpeg = t, this._message = `Still captured at ${(/* @__PURE__ */ new Date()).toLocaleTimeString("en", { hour12: !1 })}.`);
		} catch {
			e === this._request && (this._message = "Still unavailable. Preview requires a local, mains-powered camera with native still support.");
		} finally {
			e === this._request && (this._loading = !1);
		}
	}
	render() {
		return this.api ? j`<button type="button" ?disabled=${this.unavailable || this._loading} @click=${() => void this.load()}>${W("image-outline")}Preview still</button>
      ${this._jpeg ? j`<img width="144" height="96" src=${`data:image/jpeg;base64,${this._jpeg}`} alt=${`Preview of ${this.entity.name} (${this.entity.entity_id})`}>` : ""}
      ${this._message ? j`<small role="status">${this._message}</small>` : ""}` : "";
	}
};
customElements.get("ha-cem-camera-preview") || customElements.define("ha-cem-camera-preview", Ie);
// src/entity-picker.ts
var Le = class extends H {
	constructor(...e) {
		super(...e), this.rows = [], this.selected = [], this.previewBlocked = [], this.groupByDevice = !1, this.title = "Select entities", this._query = "", this._limit = 50;
	}
	static {
		this.properties = {
			rows: { attribute: !1 },
			selected: { attribute: !1 },
			catalog: { attribute: !1 },
			groupByDevice: { type: Boolean },
			title: {},
			previewApi: { attribute: !1 },
			previewBlocked: { attribute: !1 },
			_query: { state: !0 },
			_limit: { state: !0 }
		};
	}
	static {
		this.styles = U;
	}
	render() {
		let e = this.rows.filter((e) => `${e.name} ${e.entity_id} ${e.domain} ${e.integration}`.toLowerCase().includes(this._query.toLowerCase())), t = new Map(this.catalog?.devices.map((e) => [e.id, e.name])), n = new Map(this.catalog?.areas.map((e) => [e.id, e.name])), r = (e) => `${t.get(e.device_id) ?? "Unregistered device"} · ${e.domain}`;
		return this.groupByDevice && e.sort((e, t) => r(e).localeCompare(r(t))), j`<label class="field">Search ${this.title.toLowerCase()}
      <input type="search" .value=${this._query} @input=${(e) => {
			this._query = e.target.value, this._limit = 50;
		}}>
    </label><p class="muted">${e.length} matches • ${this.selected.length} selected</p>
    ${e.length ? Z(e.slice(0, this._limit), (e) => e.id, (i, a) => j`
      ${this.groupByDevice && (!a || r(i) !== r(e[a - 1])) ? j`<h4>${r(i)}</h4>` : ""}
      <div class="entity">
      <label class="check"><input type="checkbox" .checked=${this.selected.some((e) => e.id === i.id)}
        aria-label=${`Select ${i.entity_id}`} @change=${() => this.dispatchEvent(new CustomEvent("entity-toggle", {
			detail: i,
			bubbles: !0,
			composed: !0
		}))}>
        <span><strong>${i.name}</strong><br><small>${i.entity_id} • ${i.state ?? "No state"} • ${i.integration}</small>
          ${i.domain === "camera" && this.catalog ? j`<small>${t.get(i.device_id) ?? "No registered device"} • ${n.get(i.area_id) ?? "No area"} • Capture capability unverified</small>` : ""}
          ${i.flags.map((e) => j`<span class="badge">${e}</span>`)}
          ${i.actionable ? j`<small>Control reference only — selecting it performs no action.</small>` : ""}
        </span></label>
      ${i.domain === "camera" && this.previewApi ? j`<ha-cem-camera-preview .entity=${i} .api=${this.previewApi} .blocked=${this.previewBlocked.includes(i.id)}></ha-cem-camera-preview>` : ""}
      <details><summary>Entity details</summary><p>${i.category || "No category"} • features ${i.supported_features} • ${i.last_updated ?? "No state timestamp"}</p>
        <pre>${JSON.stringify(i.attributes, null, 2)}</pre>
        <p class="muted">Registered domain actions (not executed or device-verified): ${i.actions.join(", ") || "None"}</p>
      </details></div>`) : j`<p>No matching entities. Registry-only and disabled entries appear when registered; they are never enabled automatically.</p>`}
    ${e.length > this._limit ? j`<p>Showing ${this._limit} of ${e.length} matches.</p><button @click=${() => this._limit += 50}>${W("chevron-down")}Show more entities</button>` : ""}`;
	}
};
customElements.get("ha-cem-entity-picker") || customElements.define("ha-cem-entity-picker", Le);
// src/rule-replay.ts
var Re = () => ({
	trigger: 1,
	at: 0,
	before: "",
	after: ""
}), ze = class extends H {
	constructor(...e) {
		super(...e), this.busy = !1, this.samples = [Re()], this.overrides = {};
	}
	static {
		this.properties = {
			triggers: { attribute: !1 },
			conditionRefs: { attribute: !1 },
			result: { attribute: !1 },
			busy: { type: Boolean },
			samples: { state: !0 },
			overrides: { state: !0 }
		};
	}
	static {
		this.styles = U;
	}
	submit(e) {
		e.preventDefault();
		let t = e.target, n = new FormData(t), r = {
			start: String(n.get("start") ?? ""),
			until: Number(n.get("until")),
			conditions: Object.fromEntries(Object.entries(this.overrides).filter(([, e]) => e !== "")),
			signals: this.samples.map((e) => {
				let t = this.triggers[e.trigger - 1], n = {
					trigger: e.trigger,
					at: e.at,
					before: e.before || null,
					after: e.after || null
				};
				return t.kind === "event" ? {
					...n,
					before: "previous event",
					after: "new event",
					after_attributes: { event_type: e.after }
				} : t.kind === "attribute" ? {
					...n,
					before: "active",
					after: "active",
					before_attributes: { [t.attribute]: e.before },
					after_attributes: { [t.attribute]: e.after }
				} : n;
			})
		};
		this.dispatchEvent(new CustomEvent("simulate-rule", {
			detail: r,
			bubbles: !0,
			composed: !0
		}));
	}
	set(e, t) {
		this.samples = this.samples.map((n, r) => r === e ? {
			...n,
			...t
		} : n), this.dispatchEvent(new CustomEvent("clear-replay", {
			bubbles: !0,
			composed: !0
		}));
	}
	render() {
		return this.triggers.length ? j`<h3>Dry-run Rule</h3>
      <p>Enter synthetic signals in time order. Conditions use current HA states unless you enter an override. The report lists any matching cameras and planned actions.</p>
      <form @submit=${this.submit}>
        <div class="grid"><label class="field">Start time (ISO 8601, optional)<input name="start" maxlength="40" placeholder="2026-12-03T18:00:00Z"></label>
        <label class="field">Run through second<input name="until" type="number" min="0" max="86400" value="60" required></label></div>
        ${this.samples.map((e, t) => {
			let n = this.triggers[e.trigger - 1];
			return j`<fieldset><legend>Signal ${t + 1}</legend><div class="grid">
            <label class="field">Source trigger<select @change=${(e) => this.set(t, { trigger: Number(e.target.value) })}>
              ${this.triggers.map((t, n) => j`<option value=${n + 1} .selected=${e.trigger === n + 1}>${n + 1}. ${t.label || t.ref?.entity_id || t.event_type || "Unconfigured"}</option>`)}</select></label>
            <label class="field">Offset seconds<input type="number" min="0" max="86400" .value=${String(e.at)} required @change=${(e) => this.set(t, { at: Number(e.target.value) })}></label>
            ${n?.kind === "bus" ? "" : j`
              ${n?.kind === "event" ? "" : j`<label class="field">Before<input maxlength="255" .value=${e.before} @change=${(e) => this.set(t, { before: e.target.value })}></label>`}
              <label class="field">${n?.kind === "event" ? "Event value" : "After"}<input maxlength="255" .value=${e.after} @change=${(e) => this.set(t, { after: e.target.value })}></label>`}
            </div>${this.samples.length > 1 ? j`<button type="button" @click=${() => {
				this.samples = this.samples.filter((e, n) => n !== t);
			}}>${W("minus-circle-outline")}Remove signal ${t + 1}</button>` : ""}</fieldset>`;
		})}
        ${this.conditionRefs.length ? j`<details><summary>Override condition states</summary>${this.conditionRefs.map((e) => j`<label class="field">${e.entity_id}<input maxlength="255" placeholder="Use current state" @change=${(t) => {
			this.overrides = {
				...this.overrides,
				[e.id]: t.target.value
			};
		}}></label>`)}</details>` : ""}
        <div class="buttons"><button type="button" ?disabled=${this.samples.length >= 16} @click=${() => {
			this.samples = [...this.samples, Re()];
		}}>${W("plus-circle-outline")}Add signal</button>
        <button class="primary" type="submit" ?disabled=${this.busy || this.samples.some((e) => e.trigger > this.triggers.length)}>${W("play-circle-outline")}Run dry run</button></div>
      </form>
      ${this.result ? j`<section aria-label="Dry-run results"><h3>Simulated results</h3>${this.result.results.map((e) => j`<article class="card">
        <p>+${e.offset}s · <strong>${e.status.replaceAll("_", " ")}</strong></p>
        ${e.sources?.length ? j`<p>Signals: ${e.sources.map((e) => e.label).join(", ")}</p>` : ""}
        ${e.conditions?.length ? j`<ul>${e.conditions.map((e) => j`<li>${e.input}: ${e.result}</li>`)}</ul>` : ""}
        ${e.planned ? j`<p>Planned capture: ${e.planned.capture} for ${e.camera_ids?.length ?? 0} camera(s). Planned destinations: ${e.planned.destinations.join(", ") || "None"}. Scripts: ${e.planned.scripts.join(", ") || "None"}.</p>` : ""}
      </article>`)}</section>` : ""}` : j`<p>Add a trigger to run a dry run.</p>`;
	}
};
customElements.get("ha-cem-rule-replay") || customElements.define("ha-cem-rule-replay", ze);
// src/wizard.ts
var Be = [
	"text-box-outline",
	"cctv",
	"link-variant",
	"lightning-bolt-outline",
	"filter-outline",
	"camera-outline",
	"database-outline",
	"bell-outline",
	"heart-pulse",
	"gesture-tap-button",
	"check-circle-outline",
	"clipboard-check-outline"
], Ve = [
	["Snapshot", "image-outline"],
	["Archive", "archive-outline"],
	["Live View", "video-outline"]
], He = class extends H {
	constructor(...e) {
		super(...e), this._storageBusy = !1, this._storageResult = "", this.replayBusy = !1, this.canApply = !1, this.testEvent = "", this.cameraDefaults = {
			power: "unknown",
			connection: "unknown"
		}, this.step = 1, this.busy = !1, this.isTemplate = !1;
	}
	static {
		this.properties = {
			profile: { attribute: !1 },
			catalog: { attribute: !1 },
			validation: { attribute: !1 },
			baseline: { attribute: !1 },
			step: { type: Number },
			busy: { type: Boolean },
			isTemplate: { type: Boolean },
			cameraDefaults: { attribute: !1 },
			library: { attribute: !1 },
			libraryEditing: { attribute: !1 },
			replay: { attribute: !1 },
			replayBusy: { type: Boolean },
			canApply: { type: Boolean },
			testEvent: {},
			api: { attribute: !1 },
			_storageBusy: { state: !0 },
			_storageResult: { state: !0 }
		};
	}
	static {
		this.styles = [U, o`
    nav { display: flex; flex-wrap: wrap; gap: 5px; } nav button { font-size: 13px; }
    nav button[aria-current=step] { background: var(--primary-color, #03a9f4); color: var(--text-primary-color, white); }
    footer { display: flex; flex-wrap: wrap; gap: 10px; padding-block: 18px; }
    .preview { border: 1px dashed var(--divider-color, #aaa); padding: 14px; }
  `];
	}
	updated(e) {
		e.has("step") && this.shadowRoot?.querySelector("h2")?.focus();
	}
	event(e, t) {
		this.dispatchEvent(new CustomEvent(e, {
			detail: t,
			bubbles: !0,
			composed: !0
		}));
	}
	changeProfile(e) {
		let t = structuredClone(this.profile);
		e(t), this.event("profile-change", t);
	}
	get(e) {
		return e.split(".").reduce((e, t) => e[t], this.profile);
	}
	set(e, t) {
		this.changeProfile((n) => {
			let r = e.split("."), i = n;
			for (let e of r.slice(0, -1)) i = i[e];
			i[r.at(-1)] = t;
		});
	}
	input(e, t, n = "text", r = 0, i = 1e5) {
		return j`<label class="field">${e}<input type=${n} min=${r} max=${i} maxlength=${[
			"name",
			"site",
			"group"
		].includes(t) ? 120 : t === "notifications.message" ? 1e3 : 255}
      .value=${String(this.get(t) ?? "")} @change=${(e) => {
			let r = e.target;
			r.reportValidity() && this.set(t, n === "number" ? Number(r.value) : r.value);
		}}></label>`;
	}
	select(e, t, n, r) {
		return j`<label class="field">${e}<select .value=${String(this.get(t))} @change=${(e) => this.set(t, e.target.value)}>
      ${n.map((e, n) => j`<option value=${e} .selected=${this.get(t) === e}>${r?.[n] ?? e.replaceAll("_", " ")}</option>`)}</select></label>`;
	}
	check(e, t) {
		return j`<label class="check"><input type="checkbox" .checked=${!!this.get(t)} @change=${(e) => this.set(t, e.target.checked)}>${e}</label>`;
	}
	advanced(e, t) {
		return this.profile.mode === "advanced" ? t : j`<details><summary>${e}</summary>${t}</details>`;
	}
	picker(e, t, n, r, i = !1, a = !1) {
		let o = a ? this.profile.cameras.filter((e) => ["battery", "solar"].includes(e.power) || ["cloud", "hybrid"].includes(e.connection)).flatMap((e) => [
			e.ref.id,
			e.capture.id,
			e.live.id
		]) : [];
		return j`<ha-cem-entity-picker .title=${e} .rows=${t} .selected=${n} .catalog=${this.catalog} .groupByDevice=${i}
      .previewApi=${a ? this.api : void 0} .previewBlocked=${o}
      @entity-toggle=${(e) => {
			e.stopPropagation();
			let t = e.detail;
			r(n.some((e) => e.id === t.id) ? n.filter((e) => e.id !== t.id) : [...n, K(t)]);
		}}></ha-cem-entity-picker>`;
	}
	recipientChoices(e, t) {
		let n = this.get(t);
		return j`<fieldset><legend>${e}</legend>${this.catalog.recipients.length ? this.catalog.recipients.map((e) => j`
      <label class="check"><input type="checkbox" .checked=${n.includes(e.id)} @change=${() => this.set(t, n.includes(e.id) ? n.filter((t) => t !== e.id) : [...n, e.id])}>
        <span>${e.name}<br><small>${e.kind} • ${e.usable ? "Registered destination" : "Unavailable"} • delivery/attachments unverified</small></span></label>`) : j`<p>No notification destinations are registered.</p>`}</fieldset>`;
	}
	name(e) {
		return this.catalog.entities.find((t) => t.id === e)?.name ?? e;
	}
	resourcePicker(e) {
		let t = this.library?.filter((t) => t.kind === e) ?? [];
		return !t.length || this.libraryEditing ? "" : j`<label class="field">Use saved ${e} configuration<select @change=${(e) => {
			let n = e.target, r = t.find((e) => e.id === n.value);
			r && this.changeProfile((e) => {
				r.kind === "camera" ? (e.cameras = [...e.cameras.filter((e) => e.ref.id !== r.value.ref.id), {
					...structuredClone(r.value),
					source_config: {
						id: r.id,
						revision: r.revision
					}
				}], e.primary_camera_id ||= r.value.ref.id) : (e.notifications = structuredClone(r.value), e.recipient_plan = {
					id: r.id,
					revision: r.revision
				});
			}), n.value = "";
		}}><option value="">Choose configuration</option>${t.map((e) => j`<option value=${e.id}>${e.name} · revision ${e.revision}</option>`)}</select></label>`;
	}
	saveResource(e, t = 0) {
		return this.libraryEditing && this.libraryEditing.kind !== e ? "" : j`<form class="row" @submit=${(n) => {
			n.preventDefault();
			let r = String(new FormData(n.target).get("name") ?? "").trim();
			if (!r) return;
			let i = e === "camera" ? {
				name: r,
				kind: e,
				value: this.profile.cameras[t]
			} : {
				name: r,
				kind: e,
				value: this.profile.notifications
			};
			this.event("save-resource", i);
		}}>
      <label class="field">Reusable ${e} name<input name="name" maxlength="120" required .value=${this.libraryEditing?.name ?? ""}></label>
      <button ?disabled=${this.busy} type="submit">${W("content-save-outline")}${this.libraryEditing ? "Update" : "Save reusable"} ${e}</button>
    </form>`;
	}
	general() {
		return j`${this.input("Profile name", "name")}
      <label class="field">Description<textarea maxlength="2000" .value=${this.profile.description} @change=${(e) => this.set("description", e.target.value)}></textarea></label>
      <div class="grid">${this.select("Setup mode", "mode", ["quick", "advanced"], ["Quick Setup", "Advanced Setup"])}
        ${this.select("Preset", "preset", we)}${this.input("Site / location", "site")}${this.input("Group name (optional)", "group")}</div>
      <label class="field">Area<select .value=${this.profile.area_id} @change=${(e) => this.set("area_id", e.target.value)}>
        <option value="" .selected=${!this.profile.area_id}>No area</option>${this.catalog.areas.map((e) => j`<option value=${e.id} .selected=${this.profile.area_id === e.id}>${e.name}</option>`)}</select></label>
      <p>Quick Setup starts with the defaults and groups optional fields. Advanced Setup shows those fields directly. Both save disabled drafts. Presets label the intended use.</p>`;
	}
	cameras() {
		let e = this.catalog.entities.filter((e) => e.domain === "camera");
		return j`<p>Select one or more cameras. Streams and channels remain distinct even when they share an NVR device. Preview still requests one image on demand from a local, mains-powered camera.</p>
      ${this.resourcePicker("camera")}
      ${this.picker("Cameras", e, this.profile.cameras.map((e) => e.ref), (e) => this.changeProfile((t) => {
			t.cameras = e.map((e) => t.cameras.find((t) => t.ref.id === e.id) ?? {
				ref: e,
				capture: e,
				live: e,
				power: this.cameraDefaults.power,
				connection: this.cameraDefaults.connection,
				wake_allowed: !1,
				frame_override: 0,
				request_budget: 0,
				request_warning_percent: 80,
				power_status: Ce()
			}), t.cameras.some((e) => e.ref.id === t.primary_camera_id) || (t.primary_camera_id = t.cameras[0]?.ref.id ?? "");
		}), !1, !0)}
      ${this.profile.cameras.map((t, n) => j`<fieldset><legend>${this.name(t.ref.id)}</legend>
        <label class="check"><input type="radio" name="primary-camera" .checked=${this.profile.primary_camera_id === t.ref.id} @change=${() => this.set("primary_camera_id", t.ref.id)}>Primary camera</label>
        <div class="grid">${["capture", "live"].map((r) => j`<label class="field">${r === "capture" ? "Capture entity" : "Live-view entity"}<select .value=${t[r].id} @change=${(t) => {
			let i = e.find((e) => e.id === t.target.value);
			i && this.set(`cameras.${n}.${r}`, K(i));
		}}>${e.some((e) => e.id === t[r].id) ? "" : j`<option value=${t[r].id} selected>Missing: ${t[r].entity_id}</option>`}${e.map((e) => j`<option value=${e.id} .selected=${t[r].id === e.id}>${e.name} — ${e.entity_id}</option>`)}</select></label>`)}
          ${this.select("Power source", `cameras.${n}.power`, [
			"unknown",
			"mains",
			"battery",
			"solar"
		])}
          ${this.select("Connection mode", `cameras.${n}.connection`, [
			"unknown",
			"local_direct",
			"local_hub",
			"cloud",
			"hybrid"
		])}
          ${this.input("Frame override (0 = power-aware default)", `cameras.${n}.frame_override`, "number", 0, 10)}</div>
        ${this.check("Permit event-time wake-up", `cameras.${n}.wake_allowed`)}
        <p class="muted">Planned frames: ${q(this.profile, t)}. Capture behavior depends on the selected camera integration.</p>
        <button @click=${() => this.changeProfile((e) => {
			e.cameras.splice(n, 1), e.primary_camera_id === t.ref.id && (e.primary_camera_id = e.cameras[0]?.ref.id ?? "");
		})}>${W("minus-circle-outline")}Remove camera reference</button>
        ${this.saveResource("camera", n)}
      </fieldset>`)}`;
	}
	related() {
		let e = Te(this.catalog, this.profile.cameras.map((e) => e.ref.id)), t = (e) => this.set("entities", e);
		return j`<h3>All same-device entities</h3><p>Every registered domain is included. Selecting a control only stores a reference; it does not operate or enable it.</p>
      ${this.picker("Same-device entities", e.same, this.profile.entities, t, !0)}
      <h3>Related-device suggestions — separate provenance</h3>
      ${e.suggestions.length ? e.suggestions.map(({ entity: e, provenance: n }) => j`<label class="check"><input type="checkbox" .checked=${this.profile.entities.some((t) => t.id === e.id)} @change=${() => t(this.profile.entities.some((t) => t.id === e.id) ? this.profile.entities.filter((t) => t.id !== e.id) : [...this.profile.entities, K(e)])}>
        <span>${e.name} <small>${e.entity_id}</small><br>${n.join("; ")} — suggestion, not a same-device match</span></label>`) : j`<p>No related-device suggestions.</p>`}
      <h3>Arbitrary external entities / sensors</h3>
      ${this.picker("External entities", this.catalog.entities, this.profile.entities, t)}
      <h3>Selected references (including missing entities)</h3>${this.profile.entities.map((e) => j`<p>${this.name(e.id)} — ${e.entity_id} <button @click=${() => t(this.profile.entities.filter((t) => t.id !== e.id))}>${W("minus-circle-outline")}Remove reference</button></p>`)}`;
	}
	triggers() {
		let e = this.catalog.entities.filter((e) => this.profile.entities.some((t) => t.id === e.id));
		return j`<p>ANY accepts any matching signal. ALL requires each configured trigger to match within the correlation window. Conditions are checked when the signals qualify.</p>
      <div class="grid">${this.select("Event combination", "triggers.mode", ["ANY", "ALL"])}${this.input("Correlation window (seconds)", "triggers.window", "number", 1, 3600)}
        ${this.select("Trigger-to-camera mapping", "triggers.mapping", [
			"all",
			"related",
			"explicit"
		], [
			"All group cameras",
			"Cameras on the same device",
			"Explicit camera mapping"
		])}</div>
      ${e.length ? j`<label class="field">Add selected trigger entity<select aria-label="Add trigger entity" .value=${""} @change=${(t) => {
			let n = e.find((e) => e.id === t.target.value);
			n && this.changeProfile((e) => e.triggers.items.push({
				ref: K(n),
				kind: "state",
				from_value: "",
				to_value: "",
				attribute: "",
				duration: 0,
				camera_ids: [],
				threshold: "",
				comparison: "above"
			})), t.target.value = "";
		}}><option value="">Choose an entity</option>${e.map((e) => j`<option value=${e.id}>${e.entity_id}</option>`)}</select></label>` : j`<p>Select trigger references in Related Entities first. Empty trigger plans may still be saved as disabled drafts.</p>`}
      <button @click=${() => this.changeProfile((e) => e.triggers.items.push({
			kind: "bus",
			event_type: "",
			from_value: "",
			to_value: "",
			attribute: "",
			duration: 0,
			camera_ids: [],
			threshold: "",
			comparison: "above"
		}))}>${W("plus-circle-outline")}Add event-bus trigger</button>
      ${this.profile.triggers.items.map((e, t) => j`<fieldset><legend>${e.ref?.entity_id ?? "Event bus"}</legend><div class="grid">
        ${e.ref ? this.select("Trigger type", `triggers.items.${t}.kind`, [
			"state",
			"numeric",
			"attribute",
			"event"
		]) : this.input("Exact HA event type", `triggers.items.${t}.event_type`)}
        ${this.input("Event label", `triggers.items.${t}.label`)}
        ${["state", "attribute"].includes(e.kind) ? this.input("From value (literal string)", `triggers.items.${t}.from_value`) : ""}
        ${[
			"state",
			"attribute",
			"event"
		].includes(e.kind) ? this.input("To / event value (literal string)", `triggers.items.${t}.to_value`) : ""}
        ${e.kind === "attribute" ? this.input("Attribute name", `triggers.items.${t}.attribute`) : ""}
        ${[
			"state",
			"attribute",
			"numeric"
		].includes(e.kind) ? this.input("Duration (seconds)", `triggers.items.${t}.duration`, "number", 0, 86400) : ""}
        ${e.kind === "numeric" ? j`${this.input("Numeric threshold", `triggers.items.${t}.threshold`)}${this.select("Comparison", `triggers.items.${t}.comparison`, ["above", "below"])}` : ""}</div>
        ${this.profile.triggers.mapping === "explicit" ? this.profile.cameras.map((n) => j`<label class="check"><input type="checkbox" .checked=${e.camera_ids.includes(n.ref.id)} @change=${() => this.set(`triggers.items.${t}.camera_ids`, e.camera_ids.includes(n.ref.id) ? e.camera_ids.filter((e) => e !== n.ref.id) : [...e.camera_ids, n.ref.id])}>${this.name(n.ref.id)}</label>`) : ""}
        <button @click=${() => this.changeProfile((e) => e.triggers.items.splice(t, 1))}>${W("minus-circle-outline")}Remove trigger plan</button></fieldset>`)}`;
	}
	conditions() {
		return j`<p>AND/OR combines state conditions separately from event-time correlation. The schedule uses your Home Assistant time zone.</p>
      ${this.advanced("Optional condition settings", j`<div class="grid">${this.select("Condition combination", "conditions.operator", ["AND", "OR"])}${this.input("Start time (optional)", "conditions.start", "time")}${this.input("End time (optional)", "conditions.end", "time")}
      ${this.input("Debounce (seconds)", "conditions.debounce", "number", 0, 3600)}${this.input("Rule cooldown (seconds)", "conditions.cooldown", "number", 0, 86400)}${this.input("Camera cooldown (seconds)", "conditions.camera_cooldown", "number", 0, 86400)}${this.select("Unavailable inputs", "conditions.unavailable", ["block", "warn"])}</div>
      <div class="row">${[
			"Mon",
			"Tue",
			"Wed",
			"Thu",
			"Fri",
			"Sat",
			"Sun"
		].map((e, t) => j`<label class="check"><input type="checkbox" .checked=${this.profile.conditions.days.includes(t)} @change=${() => this.set("conditions.days", this.profile.conditions.days.includes(t) ? this.profile.conditions.days.filter((e) => e !== t) : [...this.profile.conditions.days, t])}>${e}</label>`)}</div>
      ${this.picker("Alarm, presence or helper conditions", this.catalog.entities, this.profile.conditions.entities, (e) => this.set("conditions.entities", e))}
      ${this.input("Default required condition state", "conditions.state")}
      ${this.profile.conditions.entities.map((e) => j`<label class="field">State override for ${this.name(e.id)}
        <input maxlength="255" .value=${this.profile.conditions.states?.[e.id] ?? ""} placeholder="Use default condition state" @change=${(t) => {
			let n = t.target.value, r = { ...this.profile.conditions.states };
			n ? r[e.id] = n : delete r[e.id], this.set("conditions.states", r);
		}}></label>`)}`)}`;
	}
	capture() {
		return j`<p class="notice">Power policy applies to tests. Unknown power and battery or solar cameras without wake permission skip capture.</p>
      ${this.advanced("Optional capture settings", j`<div class="grid">${this.select("Capture adapter", "capture.method", [
			"native",
			"existing_script",
			"unsupported"
		], [
			"HA native snapshot",
			"Existing HA script",
			"Other adapter — unsupported"
		])}
        ${this.input("Mains frame count", "capture.frames", "number", 1, 10)}${this.input("Capture timeout (seconds)", "capture.timeout", "number", 1, 120)}${this.input("Retries", "capture.retries", "number", 0, 3)}
        ${this.select("Primary image", "capture.image", ["last_valid", "first_valid"])}</div>
      <label class="field">Mains offsets from event start (comma-separated seconds)<input .value=${this.profile.capture.offsets.join(", ")} @change=${(e) => {
			let t = e.target.value.split(",").map((e) => Number(e.trim()));
			t.length > 10 || t.some((e) => !Number.isInteger(e) || e < 0 || e > 300) ? (e.target.setCustomValidity("Use 1–10 integer offsets between 0 and 300 seconds"), e.target.reportValidity()) : (e.target.setCustomValidity(""), this.set("capture.offsets", t));
		}}></label>${this.check("Plan parallel group capture (subject to future worker limits)", "capture.parallel")}
      ${this.profile.capture.method === "existing_script" ? j`
        ${this.picker("Existing capture script", this.catalog.entities.filter((e) => e.domain === "script"), this.profile.capture.script, (e) => this.set("capture.script", e.slice(-1)))}
        ${this.input("Script filename field", "capture.script_filename_field")}
        ${this.input("Script camera entity field (optional)", "capture.script_camera_field")}
        <p>The existing script receives a new private filename and can use its own approved camera configuration.</p>` : ""}`)}
      <p>Default mains offsets: +1, +3, +6 seconds. Battery/solar plans use their own event-driven frame policy, not these idle schedules.</p>
      ${this.captureTest()}`;
	}
	captureTest() {
		let e = this.profile.cameras.find((e) => e.ref.id === this.profile.primary_camera_id);
		return j`<div class="buttons"><button ?disabled=${!(e?.power === "mains" || ["battery", "solar"].includes(e?.power ?? "") && e?.wake_allowed) || this.profile.capture.method === "unsupported" || this.busy} @click=${() => this.event("test-event", { kind: "snapshot" })}>${W("camera-outline")}Test snapshot</button>
      ${this.testEvent ? j`<a class="action" href=${`/ha-cem/event/${this.testEvent}`} target="_blank" rel="noopener">${W("image-outline")}Open test event</a>` : ""}</div>`;
	}
	notificationTest(e) {
		let t = this.profile.notifications, n = e === "push" ? t.recipients : t.email_recipients;
		return n.length ? j`<form class="row" @submit=${(t) => {
			t.preventDefault();
			let n = new FormData(t.target).get("target");
			typeof n == "string" && this.event("test-event", {
				kind: e,
				target: n
			});
		}}><label class="field">Test ${e} destination<select name="target" required>
      ${n.map((e) => j`<option value=${e}>${this.catalog.recipients.find((t) => t.id === e)?.name ?? e}</option>`)}</select></label>
      <button type="submit" ?disabled=${this.busy}>${W("send-outline")}Test ${e}</button></form>` : j`<p>Select a destination to test ${e}.</p>`;
	}
	storage() {
		let e = this.profile.cameras.reduce((e, t) => e + q(this.profile, t), 0), t = this.profile.storage.retention_days || 30, n = e * this.profile.storage.average_jpeg_kb * this.profile.storage.events_per_day * t / 1024;
		return j`${this.select("Managed storage root", "storage.root_id", ["managed_default"], ["Private managed archive"])}
      <div class="grid">${this.input("Retention (days)", "storage.retention_days", "number", 0, 3650)}${this.input("Average JPEG size (KB, estimate)", "storage.average_jpeg_kb", "number", 1, 2e4)}
        ${this.input("Estimated events per day", "storage.events_per_day", "number", 0, 1e5)}${this.input("Quota plan (MB, 0 = unset)", "storage.quota_mb", "number", 0, 1e7)}</div>
      <p>Set retention to 0 to inherit the archive policy. Estimated use over ${t} days is ${Math.round(n).toLocaleString("en")} MB.</p>
      <button ?disabled=${!this.api || this._storageBusy} @click=${() => void this.verifyStorage()}>${W("harddisk")}Test managed storage</button>
      ${this._storageResult ? j`<p role="status">${this._storageResult}</p>` : ""}
      <p><a href="/ha-cem/storage" target="_blank" rel="noopener">Open storage and cleanup preview in a new tab</a></p>`;
	}
	async verifyStorage() {
		if (this.api && !this._storageBusy) {
			this._storageBusy = !0, this._storageResult = "";
			try {
				let e = await this.api("archive/verify", "POST", { root: this.profile.storage.root_id }), t = (e) => Math.round(e / 1024 ** 2).toLocaleString("en");
				this._storageResult = `Read and write check passed. ${t(e.free_bytes)} MiB free of ${t(e.total_bytes)} MiB.`, (e.low_space || e.quota_reached) && (this._storageResult += " The space reserve or quota may block new frames.");
			} catch {
				this._storageResult = "Managed storage could not be verified.";
			} finally {
				this._storageBusy = !1;
			}
		}
	}
	notifications() {
		let e = this.profile.notifications;
		return j`<p class="notice">Use a verified SMTP entity for attachments. Confirm the Mobile App platform for rich Android push. A submitted action does not confirm delivery.</p>
      ${this.resourcePicker("recipient")}
      ${this.select("Notification plan", "notifications.mode", [
			"push",
			"email",
			"both",
			"archive"
		], [
			"Push only",
			"Email only",
			"Push + Email",
			"Archive only"
		])}
      ${this.recipientChoices("Push / generic notification destinations", "notifications.recipients")}
      <h3>Registered Mobile App devices — separate from destinations</h3>
      <p>${this.catalog.mobile_devices.length ? this.catalog.mobile_devices.map((e) => e.name).join(", ") : "No Mobile App device registrations."} Registration alone does not establish a usable notify action or platform.</p>
      ${e.recipients.map((t) => {
			let n = e.mappings.find((e) => e.destination_id === t), r = (n, r) => this.set("notifications.mappings", [...e.mappings.filter((e) => e.destination_id !== t), ...n ? [{
				destination_id: t,
				device_id: n,
				platform: r
			}] : []]);
			return j`<fieldset><legend>User-confirmed mapping: ${this.catalog.recipients.find((e) => e.id === t)?.name ?? t}</legend>
          <label class="field">Registered device<select .value=${n?.device_id ?? ""} @change=${(e) => r(e.target.value, n?.platform ?? "unknown")}><option value="" .selected=${!n}>Unmapped / unknown</option>${this.catalog.mobile_devices.map((e) => j`<option value=${e.id} .selected=${n?.device_id === e.id}>${e.name}</option>`)}</select></label>
          <label class="field">Platform (user-confirmed, not inferred)<select ?disabled=${!n} .value=${n?.platform ?? "unknown"} @change=${(e) => r(n?.device_id ?? "", e.target.value)}>${[
				"unknown",
				"android",
				"ios",
				"other"
			].map((e) => j`<option .selected=${(n?.platform ?? "unknown") === e}>${e}</option>`)}</select></label></fieldset>`;
		})}
      <label class="field">Manual notify action references (comma-separated, staged only)<input .value=${e.manual_targets.join(", ")} @change=${(e) => this.set("notifications.manual_targets", e.target.value.split(",").map((e) => e.trim()).filter(Boolean))}></label>
      ${this.recipientChoices("Email targets — attachment capability unverified", "notifications.email_recipients")}
      ${this.windowFields("Security quiet hours", "notifications.quiet")}
      ${[.../* @__PURE__ */ new Set([...e.recipients, ...e.email_recipients])].map((t) => j`
        <label class="check"><input type="checkbox" .checked=${e.quiet_exempt.includes(t)} @change=${(n) => this.set("notifications.quiet_exempt", n.target.checked ? [...e.quiet_exempt, t] : e.quiet_exempt.filter((e) => e !== t))}>Allow ${this.catalog.recipients.find((e) => e.id === t)?.name ?? "selected destination"} during security quiet hours</label>`)}
      <div class="grid">${this.select("Email images", "notifications.email_attachments", [
			"all",
			"last",
			"inline",
			"links"
		])}${this.input("Email attachment limit (MB)", "notifications.email_limit_mb", "number", 1, 25)}
        ${this.input("Default pause duration (hours)", "notifications.pause_hours", "number", 1, 24)}${this.select("Pause channels", "notifications.pause_channel", [
			"both",
			"push",
			"email"
		])}${this.select("Pause scope", "notifications.pause_scope", [
			"profile",
			"camera",
			"sensor",
			"group",
			"site",
			"global"
		])}</div>
      <a href="/ha-cem/pauses">Open Pause Timers configuration</a>
      <h3>CAM16 Classic — illustrative preview</h3>${this.input("Title template (approved variables only at future runtime)", "notifications.title")}
      ${this.input("Message template", "notifications.message")}${this.select("Group delivery", "notifications.delivery", ["group", "per_camera"])}${this.check("Send a progressive push update when the first frame is saved", "notifications.progressive")}
      ${this.select("Notification tag policy", "notifications.tag_mode", ["event", "camera"], ["Keep each event separate", "Replace the latest notification for this scope"])}
      <div class="preview"><strong>${e.title}</strong><p>${e.message}</p><p>Inline preview uses the saved event frame.</p><div class="row">${Ve.map(([e, t]) => j`<button disabled>${W(t)}${e}</button>`)}</div><p>Default: Security channel · high priority · TTL 0 · final last-valid frame</p></div>
      <div class="buttons"><button @click=${() => this.changeProfile((e) => {
			e.notifications.title = "{camera_name} - {event_name}", e.notifications.message = "{event_name} | {actual_saved_count} snapshots saved | {local_time}", e.notifications.template = "cam16_classic", e.notifications.progressive = !1;
		})}>${W("restore")}Reset to CAM16 Defaults</button>
      </div>
      ${this.notificationTest("push")}${this.notificationTest("email")}
      ${this.testEvent ? j`<p>Notification tests can attach frames from the <a href=${`/ha-cem/event/${this.testEvent}`} target="_blank" rel="noopener">last test event</a>.</p>` : ""}
      ${this.saveResource("recipient")}`;
	}
	health() {
		let e = this.catalog.entities.filter((e) => e.domain === "binary_sensor"), t = this.catalog.entities.filter((e) => e.domain === "sensor"), n = [
			["sleep", "Sleeping sensor (On means sleeping)"],
			["battery", "Battery percentage sensor"],
			["charging", "Charging sensor (On means charging)"],
			["solar", "Solar power or energy sensor"]
		];
		return j`<p>Passive health uses existing HA states after the profile is committed. Operating rules can send technical alerts with a separate opt-in.</p>
      ${this.check("Enable passive health monitoring", "health.enabled")}${this.input("Offline threshold (seconds)", "health.offline_seconds", "number", 30, 86400)}
      ${this.check("Send technical health alerts", "health.alerts")}${this.check("Send recovery notifications", "health.recovery")}
      ${this.check("Alert when battery crosses a warning or critical level", "health.battery_alerts")}
      ${this.windowFields("Technical quiet hours", "health.quiet")}${this.windowFields("Health maintenance window", "health.maintenance")}
      ${this.picker("Existing availability sensors", this.catalog.entities, this.profile.health.entities, (e) => this.set("health.entities", e))}
      ${this.picker("Host connectivity sensors", e, this.profile.health.hosts, (e) => this.set("health.hosts", e))}
      ${this.picker("Provider connectivity sensors", e, this.profile.health.providers, (e) => this.set("health.providers", e))}
      ${this.profile.cameras.map((r, i) => {
			let a = `cameras.${i}.power_status`;
			return j`<fieldset><legend>${this.name(r.ref.id)} power and requests</legend>
          <div class="grid">${n.map(([n, i]) => {
				let o = n === "sleep" || n === "charging" ? e : t, s = r.power_status[n][0];
				return j`<label class="field">${i}<select @change=${(e) => {
					let t = o.find((t) => t.id === e.target.value);
					this.set(`${a}.${n}`, t ? [K(t)] : []);
				}}><option value="" .selected=${!s}>None</option>
              ${s && !o.some((e) => e.id === s.id) ? j`<option value=${s.id} selected>Missing: ${s.entity_id}</option>` : ""}
              ${o.map((e) => j`<option value=${e.id} .selected=${e.id === s?.id}>${e.name}</option>`)}
            </select></label>`;
			})}${this.input("Data stale after (seconds)", `${a}.stale_seconds`, "number", 60, 604800)}
          ${this.input("Battery warning (%)", `${a}.warning`, "number", 1, 100)}
          ${this.input("Battery critical (%)", `${a}.critical`, "number", 0, 99)}
          ${this.input("Capture requests per hour (0 uses power/transport default)", `cameras.${i}.request_budget`, "number", 0, 120)}
          ${this.input("Request budget warning (%)", `cameras.${i}.request_warning_percent`, "number", 1, 100)}</div></fieldset>`;
		})}
      ${this.recipientChoices("Technical health recipients", "health.recipients")}`;
	}
	windowFields(e, t) {
		return j`<fieldset><legend>${e} (HA local time)</legend>
      <div class="grid">${this.input("Start", `${t}.start`, "time")}${this.input("End", `${t}.end`, "time")}</div>
    </fieldset>`;
	}
	actions() {
		return j`<p class="notice">Additional actions are staged references only. No script, light, siren, PTZ or arbitrary service is dispatched. Disruptive controls will require later explicit validation.</p>
      ${this.picker("Existing scripts", this.catalog.entities.filter((e) => e.domain === "script"), this.profile.actions, (e) => this.set("actions", e))}`;
	}
	validationView() {
		return j`<button class="primary" @click=${() => this.event("validate-draft")}>${W("check-circle-outline")}Validate draft references</button>
      <p>Checks live registry references and staged configuration only. Failed checks never activate anything and do not prevent saving a disabled draft.</p>
      ${this.validation ? j`<h3>${this.validation.valid_for_review ? "References ready for review" : "Review needs attention"}</h3>
        ${this.validation.errors.length || this.validation.rule_errors?.length ? j`<ul role="alert">${[...this.validation.errors, ...this.validation.rule_errors ?? []].map((e) => j`<li>${e}</li>`)}</ul>` : ""}
        <ul>${this.validation.warnings.map((e) => j`<li>${e}</li>`)}</ul>
        <dl>${Object.entries(this.validation.checks).map(([e, t]) => j`<dt>${e.replaceAll("_", " ")}</dt><dd>${t.replaceAll("_", " ")}</dd>`)}</dl>` : j`<p>Validation has not run for these edits.</p>`}
      ${this.step === 11 ? j`${this.captureTest()}${this.notificationTest("push")}${this.notificationTest("email")}` : ""}
      ${this.step === 11 ? j`<ha-cem-rule-replay .triggers=${this.profile.triggers.items} .conditionRefs=${this.profile.conditions.entities} .result=${this.replay} .busy=${this.replayBusy}></ha-cem-rule-replay>` : ""}`;
	}
	review() {
		let e = this.profile, t = this.baseline ? Object.keys(e).filter((t) => JSON.stringify(e[t]) !== JSON.stringify(this.baseline[t])) : [];
		return j`<h3>${e.name || "Untitled disabled draft"}</h3>
      <dl><dt>Mode / preset</dt><dd>${e.mode} • ${e.preset}</dd><dt>Group / site</dt><dd>${e.group || "None"} / ${e.site || "None"}</dd>
        <dt>Camera plan</dt><dd>${e.cameras.map((t) => j`<p>${this.name(t.ref.id)}: capture ${t.capture.entity_id}, live ${t.live.entity_id}; ${t.power}/${t.connection}; ${q(e, t)} planned frame(s).</p>`)}</dd>
        <dt>Selected trigger/sensor references</dt><dd>${e.entities.map((e) => e.entity_id).join(", ") || "None"}</dd>
        <dt>Trigger mapping</dt><dd>${e.triggers.mode} / ${e.triggers.mapping}, ${e.triggers.window}s window. ${e.triggers.items.map((e) => `${e.ref?.entity_id || e.event_type || "Unconfigured event"}: ${e.from_value} → ${e.to_value}`).join("; ") || "No trigger plan"}</dd>
        <dt>Conditions</dt><dd>${e.conditions.operator}, cooldown ${e.conditions.cooldown}s, unavailable inputs: ${e.conditions.unavailable}</dd>
        <dt>Storage</dt><dd>Private managed archive · ${e.storage.retention_days ? `${e.storage.retention_days} days` : "Inherit retention policy"}</dd>
        <dt>Notifications</dt><dd>${e.notifications.mode}; ${e.notifications.recipients.length} push and ${e.notifications.email_recipients.length} email references; CAM16 Classic</dd>
        <dt>Pause default</dt><dd>${e.notifications.pause_hours} hours, ${e.notifications.pause_channel}, ${e.notifications.pause_scope} scope (runtime unavailable)</dd>
        <dt>Effective state</dt><dd>Disabled draft — no active monitoring or notifications</dd>
      </dl>${t.length ? j`<p>Changed since saved: ${t.join(", ")}. Saving increments the revision; stale revisions are rejected.</p>` : ""}
      ${this.validationView()}<button ?disabled=${!this.canApply || !this.validation?.activation_allowed || this.busy} @click=${() => this.event("commit-rule")}>${W("check-bold")}Commit saved draft as evaluation rule</button>
      <p>Save your changes before committing. Enable passive evaluation from Rules.</p>`;
	}
	render() {
		return !this.profile || !this.catalog ? j`<p role="status">Loading Wizard…</p>` : j`<h2 tabindex="-1">Monitoring Profile Wizard${this.isTemplate ? " — Template" : ""}</h2>
      <p class="notice">A draft can be tested explicitly. Capture and delivery from live signals require a separate confirmation in Rules.</p>
      <nav aria-label="Wizard steps">${G.map((e, t) => j`<button aria-current=${this.step === t + 1 ? "step" : "false"} @click=${() => this.event("step-change", t + 1)}>${W(Be[t])}${t + 1}. ${e}</button>`)}</nav>
      <section aria-label=${G[this.step - 1]}><h3>Step ${this.step}: ${G[this.step - 1]}</h3>${[
			() => this.general(),
			() => this.cameras(),
			() => this.related(),
			() => this.triggers(),
			() => this.conditions(),
			() => this.capture(),
			() => this.storage(),
			() => this.notifications(),
			() => this.health(),
			() => this.actions(),
			() => this.validationView(),
			() => this.review()
		][this.step - 1]()}</section>
      <footer><button ?disabled=${this.step === 1} @click=${() => this.event("step-change", this.step - 1)}>${W("chevron-left")}Back</button><button ?disabled=${this.step === 12} @click=${() => this.event("step-change", this.step + 1)}>${W("chevron-right")}Next</button>
        ${this.libraryEditing ? "" : j`<button class="primary" ?disabled=${this.busy} @click=${() => this.save(!1)}>${W("content-save-outline")}Save disabled draft</button><button ?disabled=${this.busy} @click=${() => this.save(!0)}>${W("content-copy")}Save as template</button>`}
        <button @click=${() => this.event("cancel-wizard")}>${W("close")}Cancel without changes</button></footer>`;
	}
	save(e) {
		let t = [...this.shadowRoot.querySelectorAll("input, textarea, select")].find((e) => !e.closest("form") && !e.checkValidity());
		t ? t.reportValidity() : this.event("save-draft", { asTemplate: e });
	}
};
customElements.get("ha-cem-wizard") || customElements.define("ha-cem-wizard", He);
// node_modules/lit-html/directives/keyed.js
var Ue = De(class extends Oe {
	constructor() {
		super(...arguments), this.key = N;
	}
	render(e, t) {
		return this.key = e, t;
	}
	update(e, [t, n]) {
		return t !== this.key && (Ne(e), this.key = t), n;
	}
}), We = class extends H {
	constructor(...e) {
		super(...e), this.path = "", this._src = "";
	}
	static {
		this.properties = {
			api: { attribute: !1 },
			path: {},
			_src: { state: !0 }
		};
	}
	static {
		this.styles = o`
    :host { display: block; width: min(120px, 30%); aspect-ratio: 3 / 2; }
    img { display: block; width: 100%; height: 100%; object-fit: contain; }
  `;
	}
	connectedCallback() {
		super.connectedCallback(), this.observer = new IntersectionObserver(([e]) => {
			e?.isIntersecting && (this.observer?.disconnect(), this.load());
		}), this.observer.observe(this);
	}
	disconnectedCallback() {
		this.observer?.disconnect(), super.disconnectedCallback();
	}
	async load() {
		let e = this.path;
		try {
			let { jpeg: t } = await this.api(e);
			this.isConnected && this.path === e && (this._src = `data:image/jpeg;base64,${t}`);
		} catch {}
	}
	render() {
		return this._src ? j`<img src=${this._src} alt="Event thumbnail">` : "";
	}
};
customElements.get("ha-cem-frame-thumb") || customElements.define("ha-cem-frame-thumb", We);
// src/event-view.ts
var Ge = class extends H {
	constructor(...e) {
		super(...e), this.eventId = "", this.ruleId = "", this.generation = 0, this._selected = "", this._jpeg = "", this._error = "", this._next = null, this._saving = !1, this._saved = "", this._loading = !1, this._annotationKey = 0, this.filters = new URLSearchParams(), this.loadSeq = 0, this.frameSeq = 0;
	}
	static {
		this.properties = {
			api: { attribute: !1 },
			eventId: {},
			ruleId: {},
			generation: { type: Number },
			_event: { state: !0 },
			_rows: { state: !0 },
			_selected: { state: !0 },
			_jpeg: { state: !0 },
			_error: { state: !0 },
			_next: { state: !0 },
			_choices: { state: !0 },
			_saving: { state: !0 },
			_saved: { state: !0 },
			_loading: { state: !0 },
			_annotationKey: { state: !0 }
		};
	}
	static {
		this.styles = U;
	}
	updated(e) {
		if (e.has("eventId") || e.has("ruleId")) {
			this._event = void 0, this._rows = void 0, this._next = null, this._selected = "", this._jpeg = "", this._error = "", this._saved = "", this.editRevision = void 0, this.filters = new URLSearchParams();
			let e = new URLSearchParams(location.search).get("site");
			e && !this.eventId && this.filters.set("site", e), this.frameSeq++;
		}
		(e.has("eventId") || e.has("ruleId") || e.has("generation")) && (this.eventId || !this._rows) && this.load();
	}
	async load(e) {
		let t = ++this.loadSeq;
		this._loading = !0;
		try {
			if (this.eventId) {
				let e = await this.api(`events/${encodeURIComponent(this.eventId)}`);
				if (t !== this.loadSeq || !this.isConnected) return;
				if (this.editRevision !== void 0 && this._event && (e.event.metadata = this._event.metadata), this._event = e.event, !this._selected && e.event.frames.length) {
					let t = new URLSearchParams(location.search).get("frame"), n = e.event.frames.filter((t) => t.camera_id === e.event.primary_camera_id), r = n.length ? n : e.event.frames, i = e.event.frames.find((e) => e.id === t) ?? r.at(e.event.image_policy === "first_valid" ? 0 : -1);
					this.choose(i);
				}
			} else {
				let n = new URLSearchParams(this.filters);
				e && n.set("cursor", e.join("|")), this.ruleId && n.set("rule_id", this.ruleId);
				let [r, i] = await Promise.all([this.api(`events?${n}`), e ? Promise.resolve(this._choices) : this.api("event_choices")]);
				if (t !== this.loadSeq || !this.isConnected) return;
				this._rows = e ? [...this._rows ?? [], ...r.events] : r.events, this._next = r.next_cursor, this._choices = i;
			}
			this._error = "";
		} catch {
			t === this.loadSeq && (this._error = this.eventId ? "This event is unavailable." : "Event archive could not load. Check the filter dates and retry.");
		} finally {
			t === this.loadSeq && (this._loading = !1);
		}
	}
	filter(e) {
		e.preventDefault(), this.filters = new URLSearchParams();
		for (let [t, n] of new FormData(e.currentTarget)) n && this.filters.set(t, String(n));
		this._rows = void 0, this._next = null, this.load();
	}
	async save(e) {
		if (e.preventDefault(), !this._event || this._saving) return;
		let t = this.eventId, n = new FormData(e.currentTarget);
		this._saving = !0, this._saved = "", this._error = "";
		try {
			let { metadata: e } = await this.api(`events/${t}`, "POST", {
				revision: this.editRevision ?? this._event.metadata.revision,
				reviewed: n.has("reviewed"),
				favorite: n.has("favorite"),
				protected: n.has("protected"),
				tags: String(n.get("tags")).split(",").map((e) => e.trim()).filter(Boolean),
				notes: String(n.get("notes")),
				retention_days: Number(n.get("retention_days"))
			});
			if (this.eventId !== t || !this.isConnected || !this._event) return;
			this.loadSeq++, this._loading = !1, this.editRevision = void 0, this._event = {
				...this._event,
				metadata: e
			}, this._saved = "Event details saved.";
		} catch {
			this.eventId === t && (this._error = "Changes could not be saved. Check the tag and note limits or reload the latest event details.");
		} finally {
			this._saving = !1;
		}
	}
	filtersView() {
		let e = this._choices, t = (e, t, n) => j`
      <label class="field">${t}<select name=${e}><option value="">All</option>
        ${n.map(([t, n]) => j`<option value=${t} ?selected=${this.filters.get(e) === t}>${n}</option>`)}
      </select></label>`, n = [["true", "Yes"], ["false", "No"]];
		return j`<form @submit=${this.filter}>
      <div class="grid">
        <label class="field">From date<input name="from" type="date"></label>
        <label class="field">Before date<input name="before" type="date"></label>
        ${t("camera", "Camera", e?.cameras.map((e) => [e.id, `${e.name} (${e.count})`]) ?? [])}
        ${t("site", "Site", e?.site.map((e) => [e, e]) ?? [])}
        ${t("detection", "Detection type", e?.detection.map((e) => [e, e]) ?? [])}
        ${t("status", "Status", [
			"completed",
			"partial",
			"failed",
			"interrupted",
			"capturing",
			"test_notification"
		].map((e) => [e, e.replaceAll("_", " ")]))}
        ${t("reviewed", "Reviewed", n)}${t("protected", "Protected", n)}${t("favorite", "Favorite", n)}
      </div>
      <button type="submit" ?disabled=${this._loading}>${W("filter-outline")}Apply filters</button>
    </form>`;
	}
	annotationForm(e) {
		return j`<form @submit=${this.save} @input=${() => {
			this.editRevision ??= e.revision;
		}}>
      <h3>Event details</h3>
      <fieldset ?disabled=${this._saving}>
        <label class="check"><input name="reviewed" type="checkbox" .checked=${e.reviewed}>Reviewed</label>
        <label class="check"><input name="favorite" type="checkbox" .checked=${e.favorite}>Favorite</label>
        <label class="check"><input name="protected" type="checkbox" .checked=${e.protected}>Protect from retention cleanup</label>
        <label class="field">Tags (comma-separated, up to 12 of 32 characters)<input name="tags" maxlength="396" .value=${e.tags.join(", ")}></label>
        <label class="field">Notes<textarea name="notes" maxlength="2000" .value=${e.notes}></textarea></label>
        <label class="field">Retention override in days (0 inherits)<input name="retention_days" type="number" min="0" max="3650" required .value=${String(e.retention_days)}></label>
        <button type="submit">${W("content-save-outline")}Save event details</button>
        <button type="button" @click=${() => {
			this.editRevision = void 0, this._saved = "", this._annotationKey++, this.load();
		}}>${W("refresh")}Reload event details</button>
      </fieldset>
      ${this._saved ? j`<p role="status">${this._saved}</p>` : ""}
    </form>`;
	}
	async choose(e) {
		let t = ++this.frameSeq;
		this._selected = e.id, this._jpeg = "", this._error = "";
		try {
			let n = await this.api(`events/${encodeURIComponent(this.eventId)}/frames/${encodeURIComponent(e.id)}?format=json`);
			t === this.frameSeq && this.isConnected && (this._jpeg = `data:image/jpeg;base64,${n.jpeg}`);
		} catch {
			t === this.frameSeq && (this._error = "This saved frame is unavailable.");
		}
	}
	render() {
		let e = this._error ? j`<p class="notice error" role="alert">${this._error}</p>` : "";
		if (!this.eventId) return j`<h2>Events</h2>${this.ruleId ? j`<p>Showing this profile's events. <a href="/ha-cem/events">View all events</a></p>` : ""}
      ${this._choices ? j`<p>${this._choices.count} events · ${this._choices.unreviewed} unreviewed · ${this._choices.protected} protected</p>` : ""}
      ${this.filtersView()}
      ${e}${this._rows ? this._rows.length ? Z(this._rows, (e) => e.id, (e) => j`<article class="card">
        <h3><a href=${`/ha-cem/event/${e.id}`}>${e.label}</a></h3>
        <p>${e.name}${e.site ? ` · ${e.site}` : ""} · ${new Date(e.created_at).toLocaleString("en")} · ${e.status.replaceAll("_", " ")}${e.test ? " · Test" : ""}</p>
        <p>${e.reviewed ? "Reviewed" : "Unreviewed"}${e.favorite ? " · Favorite" : ""}${e.protected ? " · Protected" : ""}</p>
        ${e.thumbnail_ids.length ? j`<a aria-label=${`Open ${e.label} frames`} href=${`/ha-cem/event/${e.id}`} style="display:flex;gap:4px">
          ${e.thumbnail_ids.map((t) => j`<ha-cem-frame-thumb .api=${this.api} .path=${`events/${e.id}/frames/${t}?thumb=1&format=json`}></ha-cem-frame-thumb>`)}
        </a>` : ""}
      </article>`) : j`<p>No events in this view.</p>` : this._error ? "" : j`<p role="status">Loading events…</p>`}
      ${this._next ? j`<button ?disabled=${this._loading} @click=${() => void this.load(this._next)}>${W("chevron-down")}Show more events</button>` : ""}`;
		let t = this._event;
		if (!t) return j`<h2>Event details</h2>${e}${this._error ? "" : j`<p role="status">Loading event…</p>`}`;
		let n = t.frames.find((e) => e.id === this._selected);
		return j`<h2>${t.label}</h2><p>${t.name} · ${new Date(t.created_at).toLocaleString("en")} · ${t.status.replaceAll("_", " ")}${t.test ? " · Test" : ""}</p>
      <a href=${t.rule_id ? `/ha-cem/events/${t.rule_id}` : "/ha-cem/events"}>Open event archive</a>
      ${e}${this._jpeg && n ? j`<img style="display:block;max-width:100%;max-height:70vh;margin-block:16px" src=${this._jpeg} alt=${`Saved frame ${n.sequence}`}> ` : t.status === "capturing" ? j`<p role="status">Capturing event frames…</p>` : t.frames.length ? "" : j`<p>No verified frames were saved.</p>`}
      <div class="buttons">${t.frames.map((e) => j`<button aria-pressed=${String(e.id === this._selected)} @click=${() => void this.choose(e)}>${W("image-outline")}
        ${t.cameras.find((t) => t.id === e.camera_id)?.name ?? "Camera"} · Frame ${e.sequence}</button>`)}</div>
      ${t.cameras.map((e) => j`<article class="card"><h3>${e.name}</h3>
        <p>${t.frames.filter((t) => t.camera_id === e.id).length} / ${e.requested} planned frames saved.</p>
        ${e.errors.length ? j`<p>${e.errors.map((e) => e.replaceAll("_", " ")).join(", ")}</p>` : ""}
        <button @click=${() => this.dispatchEvent(new CustomEvent("hass-more-info", {
			detail: { entityId: e.live_entity },
			bubbles: !0,
			composed: !0
		}))}>${W("video-outline")}Open Live View</button>
      </article>`)}
      ${Ue(`${t.id}:${t.metadata.revision}:${this._annotationKey}`, this.annotationForm(t.metadata))}
      <h3>Notification attempts</h3>${t.attempts.length ? j`<ul>${t.attempts.map((e) => j`<li>${e.channel} · ${e.outcome.replaceAll("_", " ")}</li>`)}</ul>` : j`<p>No delivery attempts recorded.</p>`}`;
	}
};
customElements.get("ha-cem-event-view") || customElements.define("ha-cem-event-view", Ge);
// src/storage-view.ts
function Q(e) {
	let t = [
		[1024 ** 3, "GiB"],
		[1024 ** 2, "MiB"],
		[1024, "KiB"],
		[1, "B"]
	], [n, r] = t.find(([t]) => e >= t) ?? t[3];
	return `${(e / n).toLocaleString("en", { maximumFractionDigits: 2 })} ${r}`;
}
var Ke = class extends H {
	constructor(...e) {
		super(...e), this.discoveredCameras = [], this._image = "", this._busy = !1, this._error = "", this._message = "", this._cameras = [];
	}
	static {
		this.properties = {
			api: { attribute: !1 },
			_status: { state: !0 },
			_preview: { state: !0 },
			_legacy: { state: !0 },
			_image: { state: !0 },
			_busy: { state: !0 },
			_error: { state: !0 },
			_message: { state: !0 },
			_cameras: { state: !0 },
			discoveredCameras: { attribute: !1 }
		};
	}
	static {
		this.styles = U;
	}
	get cameras() {
		let e = new Map(this._cameras.map((e) => [e.id, e]));
		for (let t of this.discoveredCameras) e.set(t.id, t);
		return Array.from(e.values()).sort((e, t) => e.name.localeCompare(t.name, "en"));
	}
	updated(e) {
		e.has("api") && this.refresh();
	}
	async refresh() {
		await this.perform(async () => {
			let [e, t] = await Promise.all([this.api("archive"), this.api("event_choices")]);
			this._status = e, this._cameras = t.cameras;
		});
	}
	async perform(e) {
		if (!this._busy) {
			this._busy = !0, this._error = "", this._message = "";
			try {
				await e();
			} catch {
				this._error = "The archive request failed. Refresh storage or create a fresh preview and retry.";
			} finally {
				this._busy = !1;
			}
		}
	}
	save(e) {
		e.preventDefault();
		let t = this._status;
		if (!t) return;
		let n = new FormData(e.target), r = n.has("automatic"), i = r ? window.confirm("Enable daily deletion of eligible managed events at 03:30 Home Assistant time? Protected events and original legacy files are excluded.") : !1;
		if (r && !i) return;
		let a = { ...t.values.camera_days };
		for (let e of this.cameras) {
			let t = Number(n.get(`camera_${e.id}`));
			t ? a[e.id] = t : delete a[e.id];
		}
		this.perform(async () => {
			this._status = await this.api("archive", "POST", {
				revision: t.revision,
				confirmed: i,
				values: {
					retention_days: Number(n.get("retention_days")),
					quota_mb: Number(n.get("quota_mb")),
					min_free_mb: Number(n.get("min_free_mb")),
					automatic: r,
					camera_days: a
				}
			}), this._preview = void 0, this._message = "Archive policy saved.";
		});
	}
	cleanup(e) {
		let t = this._preview?.token;
		(e !== "execute" || t && window.confirm("Permanently remove eligible indexed events and their managed JPEGs from this preview?")) && (e !== "retry" || window.confirm("Retry the previously confirmed cleanup journal?")) && this.perform(async () => {
			if (e === "preview") this._preview = await this.api("retention", "POST", { operation: e });
			else {
				let n = await this.api("retention", "POST", {
					operation: e,
					confirmed: !0,
					...e === "execute" ? { token: t } : {}
				});
				this._preview = void 0, this._status = await this.api("archive");
				let r = n.run?.outcomes.removed?.events ?? 0;
				this._message = e === "execute" ? `Cleanup removed ${r} event(s). See the audit below.` : "Recovery checked the existing journal.";
			}
		});
	}
	legacy(e) {
		e.preventDefault();
		let t = new FormData(e.target).get("root");
		this.perform(async () => {
			this._image = "", this._legacy = await this.api(`legacy?root=${encodeURIComponent(String(t))}`);
		});
	}
	showLegacy(e) {
		let t = this._legacy?.token;
		t && this.perform(async () => {
			let n = await this.api(`legacy/${t}/${e}?format=json`);
			this._image = `data:image/jpeg;base64,${n.jpeg}`;
		});
	}
	render() {
		let e = this._status, t = e?.values, n = this._busy, r = this.cameras;
		return j`<h2>Storage and Retention</h2>
      <button ?disabled=${n} @click=${() => void this.refresh()}>${W("refresh")}Refresh storage</button>
      ${this._error ? j`<p class="notice error" role="alert">${this._error}</p>` : ""}
      ${this._message ? j`<p class="notice" role="status">${this._message}</p>` : ""}
      ${e && t ? j`<section><h3>Private managed archive</h3>
        <p>${e.events} events · ${e.frames} frames · ${Q(e.used_bytes)} indexed · ${Q(e.free_bytes)} free of ${Q(e.total_bytes)}</p>
        ${e.low_space || e.quota_reached ? j`<p role="alert">New frames may be blocked by the space reserve or quota.</p>` : ""}
        <form @submit=${this.save}>
          <div class="grid">
            <label class="field">Fallback retention days<input name="retention_days" type="number" min="1" max="3650" required .value=${String(t.retention_days)}></label>
            <label class="field">Global quota (MiB)<input name="quota_mb" type="number" min="1" max="1000000" required .value=${String(t.quota_mb)}></label>
            <label class="field">Minimum free space (MiB)<input name="min_free_mb" type="number" min="0" max="100000" required .value=${String(t.min_free_mb)}></label>
          </div>
          <label class="check"><input name="automatic" type="checkbox" .checked=${t.automatic}>Run eligible cleanup daily at 03:30</label>
          ${r.length ? j`<details><summary>Per-camera retention</summary>
            <p>Zero inherits the profile or fallback. A grouped event uses the longest camera period unless it has an event override.</p>
            ${r.map((e) => j`<label class="field">${e.name} retention days
              <input name=${`camera_${e.id}`} type="number" min="0" max="3650" .value=${String(t.camera_days[e.id] ?? 0)}></label>`)}
          </details>` : ""}
          <button ?disabled=${n} type="submit">${W("content-save-outline")}Save archive policy</button>
        </form></section>` : ""}
      <section><h3>Retention preview</h3><button ?disabled=${n} @click=${() => this.cleanup("preview")}>${W("eye-outline")}Preview cleanup</button>
        ${this._preview ? j`<p role="status">${this._preview.candidates.length} eligible event(s) · ${Q(this._preview.candidates.reduce((e, t) => e + t.bytes, 0))}</p>
          ${this._preview.more ? j`<p>This batch shows the first 100 eligible events.</p>` : ""}
          <ul>${this._preview.candidates.map((e) => j`<li><a href=${`/ha-cem/event/${e.id}`}>${e.label}</a> · ${new Date(e.created_at).toLocaleString("en")} · ${e.files} frames</li>`)}</ul>
          <button ?disabled=${n || !this._preview.candidates.length} @click=${() => this.cleanup("execute")}>${W("delete-sweep-outline")}Clean up previewed events</button>` : ""}
        ${e?.runs.some((e) => !e.finished_at) ? j`<button ?disabled=${n} @click=${() => this.cleanup("retry")}>${W("restart")}Retry pending cleanup</button>` : ""}
        ${e?.runs.length ? j`<h4>Recent cleanup runs</h4>
          <ul>${e.runs.map((e) => j`<li>${new Date(e.created_at).toLocaleString("en")} · ${Object.entries(e.outcomes).map(([e, t]) => `${e.replaceAll("_", " ")}: ${t.events} events, ${t.files} frames, ${Q(t.bytes)}`).join(" · ") || "No eligible events"}</li>`)}</ul>` : ""}
      </section>
      <section><h3>Read-only legacy preview</h3><p>Preview CAM16 filenames from the Home Assistant local media area. Files remain in place.</p>
        <form class="row" @submit=${this.legacy}><label class="field">Legacy root<select name="root"><option value="local">Local media</option><option value="camera_events">Local media / camera_events</option></select></label>
          <button ?disabled=${n} type="submit">${W("folder-image")}Preview legacy files</button></form>
        ${this._image ? j`<img src=${this._image} alt="Read-only legacy frame" style="max-width:100%">` : ""}
        ${this._legacy ? j`${this._legacy.truncated ? j`<p>Preview limit reached.</p>` : ""}
          ${this._legacy.groups.length ? this._legacy.groups.map((e) => j`<article class="card"><h4>${e.name}</h4>
            <p>${e.local_timestamp.replace("T", " ")} · Unknown detection · ${e.frames.length}/3 frames${e.duplicates ? ` · ${e.duplicates} duplicates skipped` : ""}</p>
            <div class="buttons">${e.frames.map((e) => j`<button ?disabled=${n} @click=${() => this.showLegacy(e.id)}>${W("image-outline")}Preview frame ${e.sequence}</button>`)}</div></article>`) : j`<p>No matching legacy files.</p>`}` : ""}
      </section>`;
	}
};
customElements.get("ha-cem-storage-view") || customElements.define("ha-cem-storage-view", Ke);
// src/pause-view.ts
var qe = [
	15,
	30,
	60,
	120,
	240,
	480,
	720,
	1440
], Je = class extends H {
	constructor(...e) {
		super(...e), this.generation = 0, this.hours = 4, this._time = Date.now(), this._selected = "global:", this._channel = "both", this._minutes = 240, this._error = "", this._busy = !1, this.clockOffset = 0, this.request = 0, this.expiredRefresh = !1;
	}
	static {
		this.properties = {
			api: { attribute: !1 },
			catalog: { attribute: !1 },
			target: { attribute: !1 },
			hours: { type: Number },
			generation: { type: Number },
			_rows: { state: !0 },
			_time: { state: !0 },
			_selected: { state: !0 },
			_channel: { state: !0 },
			_minutes: { state: !0 },
			_error: { state: !0 },
			_busy: { state: !0 }
		};
	}
	static {
		this.styles = U;
	}
	connectedCallback() {
		super.connectedCallback(), this.timer = setInterval(() => {
			this._time = Date.now() + this.clockOffset, !this.expiredRefresh && this._rows?.pauses.some((e) => e.expires_at && Date.parse(e.expires_at) <= this._time) && (this.expiredRefresh = !0, this.load());
		}, 1e3);
	}
	disconnectedCallback() {
		super.disconnectedCallback(), clearInterval(this.timer);
	}
	updated(e) {
		e.has("hours") && (this._minutes = this.hours * 60), e.has("target") && (this._selected = this.target ? `${this.target.scope}:${this.target.id}` : "global:"), (e.has("generation") || !this._rows && e.has("api")) && this.load();
	}
	async load() {
		let e = ++this.request;
		try {
			let t = await this.api("pauses");
			if (e !== this.request || !this.isConnected) return;
			this._rows = t, this.clockOffset = Date.parse(t.now) - Date.now(), this._time = Date.now() + this.clockOffset, this._error = "", t.options.some((e) => `${e.scope}:${e.id}` === this._selected) || (this._selected = "global:");
		} catch {
			e === this.request && (this._error = "Pause state could not load. Refresh to retry.");
		} finally {
			this.expiredRefresh = !1;
		}
	}
	async change(e, t) {
		let n = this._rows?.options.find((e) => `${e.scope}:${e.id}` === this._selected);
		if (!n || this._busy) return;
		if (e !== "resume" && (!Number.isInteger(this._minutes) || this._minutes < 1 || this._minutes > 10080)) {
			this._error = "Duration must be between 1 and 10,080 minutes.";
			return;
		}
		let r = t ? this.label(t.scope, t.scope_id) : n.label, i = t?.channel ?? this._channel, a = i === "capture" ? "event capture" : i === "both" ? "push and email" : i;
		if (window.confirm(`${e === "disable" ? "Disable indefinitely" : e === "extend" ? "Change expiry from now" : e === "resume" ? "Resume this pause" : "Pause"}: ${r} · ${a}?`)) {
			this._busy = !0;
			try {
				let r = t?.id ?? crypto.randomUUID().replaceAll("-", "");
				await this.api("pauses", "POST", {
					operation: e,
					id: r,
					revision: t?.revision ?? 0,
					scope: n.scope,
					scope_id: n.id,
					channel: i,
					minutes: this._minutes,
					confirmed: !0
				}), await this.load();
			} catch {
				this._error = "Pause change failed. The scope or revision may have changed.";
			} finally {
				this._busy = !1;
			}
		}
	}
	label(e, t) {
		return this._rows?.options.find((n) => n.scope === e && n.id === t)?.label ?? t;
	}
	remaining(e) {
		if (!e.expires_at) return "Disabled indefinitely";
		let t = Math.max(0, Math.ceil((Date.parse(e.expires_at) - this._time) / 1e3)), n = [
			Math.floor(t / 3600),
			Math.floor(t % 3600 / 60),
			t % 60
		].map((e) => String(e).padStart(2, "0")).join(":");
		return t ? `Paused · ${n} remaining · resumes ${new Date(e.expires_at).toLocaleString("en")}` : "Expired";
	}
	render() {
		let e = this._rows?.options.find((e) => `${e.scope}:${e.id}` === this._selected), t = this.catalog?.entities.find((t) => t.id === e?.id), n = t?.device_id ? this.catalog.entities.filter((e) => e.device_id === t.device_id) : [], r = n.find((e) => e.attributes.device_class === "motion"), i = n.find((e) => e.attributes.device_class === "battery");
		return j`<h2>Security Pause Timers</h2>
      <p>Notification pauses keep detection, capture and event storage running. Each applicable pause is enforced independently.</p>
      ${this._error ? j`<p class="notice error" role="alert">${this._error}</p>` : ""}
      ${this._rows ? j`<section><div class="grid">
        <label class="field">Pause scope<select @change=${(e) => {
			this._selected = e.target.value;
		}}>
          ${this._rows.options.map((e) => j`<option value=${`${e.scope}:${e.id}`} .selected=${this._selected === `${e.scope}:${e.id}`}>${e.scope} · ${e.label}</option>`)}</select></label>
        <label class="field">Channels<select @change=${(e) => {
			this._channel = e.target.value;
		}}>
          ${[
			["both", "Push and email"],
			["push", "Push only"],
			["email", "Email only"],
			["health", "Technical health alerts"],
			["capture", "Advanced: pause event capture"]
		].map(([e, t]) => j`<option value=${e} .selected=${this._channel === e}>${t}</option>`)}</select></label>
        <label class="field">Duration preset<select @change=${(e) => {
			e.target.value && (this._minutes = Number(e.target.value));
		}}>
          <option value="" .selected=${!qe.includes(this._minutes)}>Custom duration</option>
          ${qe.map((e) => j`<option value=${e} .selected=${this._minutes === e}>${e < 60 ? `${e} minutes` : `${e / 60} hours`}</option>`)}</select></label>
        <label class="field">Duration (minutes)<input type="number" min="1" max="10080" .value=${String(this._minutes)} @change=${(e) => {
			this._minutes = Number(e.target.value);
		}}></label>
        </div>${t ? j`<p>State: ${t.state ?? "Unavailable"} · Motion: ${r?.state ?? "Not provided"} · Battery: ${i?.state ?? "Not provided"}</p>` : ""}
        <div class="buttons"><button ?disabled=${this._busy} @click=${() => void this.change("pause")}>${W("pause")}Pause</button>
          <button ?disabled=${this._busy} @click=${() => void this.change("disable")}>${W("pause-octagon-outline")}Disable indefinitely</button></div>
      </section>
      <h3>Active pauses</h3>${this._rows.pauses.length ? this._rows.pauses.map((e) => j`<article class="card">
        <h4>${e.scope} · ${this.label(e.scope, e.scope_id)}</h4><p>${e.channel} · ${this.remaining(e)}</p>
        <div class="buttons"><button ?disabled=${this._busy || !e.expires_at} @click=${() => void this.change("extend", e)}>${W("timer-edit-outline")}Change duration from now</button>
        <button ?disabled=${this._busy} @click=${() => void this.change("resume", e)}>${W("play")}Resume now</button></div>
      </article>`) : j`<p>Notifications ON · No active pause</p>`}` : j`<p role="status">Loading pauses…</p>`}`;
	}
};
customElements.get("ha-cem-pause-view") || customElements.define("ha-cem-pause-view", Je);
// src/health-view.ts
var $ = (e) => e ? new Date(e).toLocaleString("en") : "No report", Ye = class extends H {
	constructor(...e) {
		super(...e), this.recipients = [], this.generation = 0, this._site = new URLSearchParams(location.search).get("site") ?? "", this._error = "", this._message = "", this._busy = !1, this.loadSequence = 0;
	}
	static {
		this.properties = {
			api: { attribute: !1 },
			recipients: { attribute: !1 },
			generation: { type: Number },
			_data: { state: !0 },
			_site: { state: !0 },
			_error: { state: !0 },
			_message: { state: !0 },
			_busy: { state: !0 }
		};
	}
	static {
		this.styles = U;
	}
	connectedCallback() {
		super.connectedCallback(), this.timer = setInterval(() => void this.load(), 3e4);
	}
	disconnectedCallback() {
		clearInterval(this.timer), super.disconnectedCallback();
	}
	updated(e) {
		(e.has("api") || e.has("_site") || e.has("generation")) && this.load();
	}
	async load() {
		let e = this._site, t = ++this.loadSequence;
		try {
			let n = await this.api(`health?site=${encodeURIComponent(e)}`);
			if (!this.isConnected || t !== this.loadSequence) return;
			this._data = n, this._error = "";
		} catch {
			this.isConnected && t === this.loadSequence && (this._error = "Health status could not load.");
		}
	}
	async test(e, t) {
		if (e.preventDefault(), this._busy || !window.confirm("Send a technical health test to the selected destination?")) return;
		let n = new FormData(e.currentTarget).get("recipient");
		this._busy = !0, this._message = "";
		try {
			let e = await this.api("health", "POST", {
				rule_id: t,
				recipient: n,
				confirmed: !0
			});
			this._message = e.submitted ? "Home Assistant accepted the test request." : "No health test was submitted.";
		} catch {
			this._message = "The health test could not be submitted.";
		} finally {
			this._busy = !1;
		}
	}
	telemetry(e, t) {
		return e ? j`${t ? t[+!!e.value] : `${e.value}${e.unit ? ` ${e.unit}` : ""}`}
      · ${$(e.reported_at)}${e.stale ? " · Stale" : ""}` : "No report";
	}
	camera(e) {
		let t = e.limit ?? 0, n = e.requests ?? 0, r = Math.ceil(t * (e.request_warning_percent ?? 80) / 100);
		return j`<dl>
      <dt>Power and connection</dt><dd>${e.power} · ${e.connection?.replaceAll("_", " ")}</dd>
      <dt>Sleep signal</dt><dd>${this.telemetry(e.sleep, ["Awake", "Sleeping"])}</dd>
      <dt>Battery</dt><dd>${this.telemetry(e.battery)}${e.battery?.level && !e.battery.stale ? ` · ${e.battery.level}` : ""}</dd>
      ${e.battery_change_per_day === void 0 ? "" : j`<dt>Battery trend</dt><dd>${e.battery_change_per_day} percentage points/day across ${e.battery_samples} samples</dd>`}
      ${e.battery_gain_per_day === void 0 ? "" : j`<dt>Estimated daily recharge</dt><dd>${e.battery_gain_per_day} percentage points/day from observed increases</dd>`}
      <dt>Charging</dt><dd>${this.telemetry(e.charging, ["Discharging or idle", "Charging"])}</dd>
      <dt>Solar</dt><dd>${this.telemetry(e.solar)}</dd>
      <dt>HA-CEM capture requests in the past hour</dt><dd>${n}${t ? ` / ${t}` : " · No configured limit"}
        ${t && n >= t ? " · Budget exhausted" : t && n >= r ? " · Near budget" : ""}</dd>
    </dl>${e.battery_history?.length ? j`<details><summary>Recent battery reports</summary><ul>${e.battery_history.map((e) => j`<li>${(/* @__PURE__ */ new Date(e.at * 1e3)).toLocaleString("en")} · ${e.percent}%</li>`)}</ul></details>` : ""}`;
	}
	render() {
		let e = this._data;
		return j`<h2>Health</h2>
      <p>Channel status uses HA availability. Host and provider sensors report their own connectivity.</p>
      <div class="row"><label class="field">Site<select @change=${(e) => {
			this._site = e.target.value;
		}}>
        <option value="">All sites</option>
        ${[.../* @__PURE__ */ new Set([...e?.sites ?? [], this._site])].filter(Boolean).map((e) => j`<option value=${e} .selected=${e === this._site}>${e}</option>`)}
      </select></label><button @click=${() => void this.load()}>${W("refresh")}Refresh health</button><a href="/ha-cem/pauses">Mute health alerts in Pause Timers</a></div>
      ${this._error ? j`<p role="alert">${this._error}</p>` : e ? "" : j`<p role="status">Loading health…</p>`}
      ${this._message ? j`<p role="status">${this._message}</p>` : ""}
      ${e?.limited ? j`<p role="alert">The configured monitoring limit has been reached.</p>` : ""}
      ${e?.rows.length === 0 ? j`<p>No monitored entities for this selection. Enable passive health in a committed profile.</p>` : ""}
      ${e?.rows.map((e) => j`<article class="card">
        <h3>${e.name}</h3>
        <p>${e.kind} · <strong>${e.status}</strong> · ${e.profile}${e.site ? ` · ${e.site}` : ""}
          ${e.muted ? " · Alerts muted" : e.quiet ? " · Quiet hours" : ""}</p>
        <p>Last HA report ${$(e.reported_at)} · Last available ${$(e.last_good)}</p>
        <p>${e.reason}</p>
        ${e.offline_since === null ? "" : j`<p>Unavailable since ${(/* @__PURE__ */ new Date(e.offline_since * 1e3)).toLocaleString("en")}</p>`}
        ${e.kind === "channel" ? this.camera(e) : ""}
      </article>`)}
      ${e?.incidents.length ? j`<section><h3>Recent incidents</h3><ul>${e.incidents.map((t) => j`<li>
        ${e.rows.find((e) => e.key === t.track)?.name} · ${$(t.opened_at)}
        · ${t.recovered_at ? `Recovered ${$(t.recovered_at)}` : "Open"}
      </li>`)}</ul></section>` : ""}
      ${e?.targets.length ? j`<section><h3>Test a health notification</h3>${e.targets.map((e) => j`
        <form class="row" @submit=${(t) => void this.test(t, e.id)}>
          <label class="field">${e.name}<select name="recipient" required>
            ${e.recipients.map((e) => j`<option value=${e}>${this.recipients.find((t) => t.id === e)?.name ?? "Configured destination"}</option>`)}
          </select></label><button type="submit" ?disabled=${this._busy}>${W("send-outline")}Send health test</button>
        </form>`)}</section>` : ""}`;
	}
};
customElements.get("ha-cem-health-view") || customElements.define("ha-cem-health-view", Ye);
// src/ha-cem-panel.ts
var Xe = [
	[
		"",
		"Overview",
		"view-dashboard-outline"
	],
	[
		"events",
		"Events",
		"timeline-outline"
	],
	[
		"cameras",
		"Cameras",
		"cctv"
	],
	[
		"related",
		"Related Entities",
		"link-variant"
	],
	[
		"sensors",
		"Sensors",
		"motion-sensor"
	],
	[
		"recipients",
		"Notification Recipients",
		"bell-outline"
	],
	[
		"rules",
		"Rules",
		"source-branch"
	],
	[
		"drafts",
		"Drafts",
		"file-edit-outline"
	],
	[
		"library",
		"Reusable Configurations",
		"bookshelf"
	],
	[
		"groups",
		"Groups",
		"group"
	],
	[
		"templates",
		"Templates",
		"file-document-outline"
	],
	[
		"locations",
		"Locations",
		"map-marker-outline"
	],
	[
		"pauses",
		"Pause Timers",
		"timer-pause-outline"
	],
	[
		"health",
		"Health",
		"heart-pulse"
	],
	[
		"storage",
		"Storage",
		"database-outline"
	],
	[
		"settings",
		"Settings",
		"cog-outline"
	]
], Ze = class extends H {
	constructor(...e) {
		super(...e), this.narrow = !1, this.route = {
			prefix: "/ha-cem",
			path: ""
		}, this._drafts = [], this._rules = {
			schema_version: 1,
			rules: [],
			recent: []
		}, this._library = [], this._replayBusy = !1, this._testEvent = "", this.viewApi = (e, t, n) => this.api(e, t, n), this._settingsDirty = !1, this._step = 1, this._dirty = !1, this._busy = !1, this._loading = !0, this._message = "", this._error = "", this._query = "", this._limit = 50, this._cameraIds = [], this._externalRefs = [], this._sessionKey = "", this._requestId = 0, this._formEpoch = 0, this._editRevision = 0, this._lastPath = "", this._internalRoute = !1, this._openingId = "", this._refreshing = !1, this._manualRefresh = !1, this._refreshFailed = !1, this._lastRefresh = "", this.onBeforeUnload = (e) => {
			(this._dirty || this._settingsDirty) && (e.preventDefault(), e.returnValue = "");
		};
	}
	static {
		this.properties = {
			hass: { attribute: !1 },
			narrow: { type: Boolean },
			panel: { attribute: !1 },
			route: { attribute: !1 },
			_catalog: { state: !0 },
			_drafts: { state: !0 },
			_settings: { state: !0 },
			_settingsEdit: { state: !0 },
			_profile: { state: !0 },
			_draft: { state: !0 },
			_validation: { state: !0 },
			_step: { state: !0 },
			_dirty: { state: !0 },
			_busy: { state: !0 },
			_loading: { state: !0 },
			_message: { state: !0 },
			_error: { state: !0 },
			_query: { state: !0 },
			_limit: { state: !0 },
			_cameraIds: { state: !0 },
			_externalRefs: { state: !0 },
			_rules: { state: !0 },
			_library: { state: !0 },
			_libraryEditing: { state: !0 },
			_replay: { state: !0 },
			_replayBusy: { state: !0 },
			_testEvent: { state: !0 },
			_pauseTarget: { state: !0 },
			_manualRefresh: { state: !0 },
			_refreshFailed: { state: !0 },
			_lastRefresh: { state: !0 }
		};
	}
	static {
		this.styles = [U, o`
    :host { display: block; height: 100%; overflow: auto; background: var(--primary-background-color, #fafafa); }
    header { display: flex; align-items: center; gap: 12px; padding: 8px 16px; background: var(--app-header-background-color, var(--primary-color, #03a9f4)); color: var(--app-header-text-color, white); min-height: 64px; }
    header button { flex: 0 0 44px; padding: 0; border: 0; background: transparent; font-size: 24px; }
    header button:focus-visible { outline-color: currentColor; }
    header button ha-icon { --mdc-icon-size: 24px; margin: 0; }
    h1 { font-size: 20px; font-weight: 500; margin: 0; }
    main { max-width: 1100px; padding: 20px; margin: auto; }
    nav { display: flex; gap: 6px; flex-wrap: wrap; margin-block: 16px; }
    nav a { padding: 10px 12px; border-radius: 6px; border: 1px solid var(--divider-color, #ddd); min-height: 44px; text-decoration: none; }
    nav a[aria-current=page] { background: var(--secondary-background-color, #eee); font-weight: bold; }
    .stat { font-size: 28px; font-weight: bold; margin-block: 8px; }
    @media(max-width:600px) { main { padding: 12px; } nav a { font-size: 13px; padding: 8px; } }
  `];
	}
	connectedCallback() {
		super.connectedCallback(), window.addEventListener("beforeunload", this.onBeforeUnload), this.syncSession();
	}
	disconnectedCallback() {
		super.disconnectedCallback(), window.removeEventListener("beforeunload", this.onBeforeUnload), this._unsubscribe?.(), this._unsubscribe = void 0, this._refreshTimer && clearTimeout(this._refreshTimer), this._requestId++, this._formEpoch++, this._sessionKey = "";
	}
	updated(e) {
		e.has("hass") && this.syncSession();
		let t = this.route.path.replace(/\/$/, "");
		if (e.has("route") && t !== this._lastPath) {
			if (!this._internalRoute && (this._dirty || this._settingsDirty) && !window.confirm("Discard unsaved changes?")) {
				this.go(this._lastPath, !0);
				return;
			}
			this._internalRoute = !1, t.startsWith("/wizard") || (this._dirty = !1, this._profile = void 0, this._draft = void 0, this._formEpoch++), this._lastPath = t, this._query = "", this._limit = 50, this.openRoute();
		}
	}
	async syncSession() {
		if (!this.isConnected || !this.hass) return;
		let e = `${this.hass.user.id}:${this.hass.user.is_admin}`;
		if ((e !== this._sessionKey || this.hass.connection !== this._connection) && (this._unsubscribe?.(), this._unsubscribe = void 0, this._sessionKey = e, this._connection = this.hass.connection, this._requestId++, this._formEpoch++, this._refreshing = !1, this._manualRefresh = !1, this._refreshFailed = !1, this._lastRefresh = "", this._catalog = void 0, this._profile = void 0, this._drafts = [], this._dirty = !1, this._draft = void 0, this._defaults = void 0, this._validation = void 0, this._rules = {
			schema_version: 1,
			rules: [],
			recent: []
		}, this._library = [], this._libraryEditing = void 0, this._replay = void 0, this._testEvent = "", this._settings = void 0, this._settingsEdit = void 0, this._settingsDirty = !1, this._externalRefs = [], this._cameraIds = [], this.hass.user.is_admin)) {
			if (this._connection) {
				let t = this._connection;
				try {
					let n = await t.subscribeEvents(() => {
						this._refreshTimer && clearTimeout(this._refreshTimer), this._refreshTimer = setTimeout(() => {
							this.isConnected && this.refresh();
						}, 500);
					}, "ha_cem_updated");
					this.isConnected && this._sessionKey === e && this._connection === t ? this._unsubscribe = n : n();
				} catch {}
			}
			this.isConnected && this._sessionKey === e && await this.refresh();
		}
	}
	async api(e, t = "GET", n) {
		if (!this.hass?.user.is_admin) throw Error("Administrator access required");
		let r = await this.hass.callApi(t, `ha_cem/${e}`, n);
		if (!r || typeof r != "object" || r.schema_version !== 1) throw Error("Unsupported API schema");
		return r;
	}
	async refresh(e = !1) {
		if (!this.hass?.user.is_admin || (e && (this._manualRefresh = !0), this._refreshing)) return;
		this._refreshing = !0, this._refreshFailed = !1;
		let t = ++this._requestId, n = "Camera Event Manager did not respond. Check its setup in Settings → Devices & services, then refresh discovery.";
		try {
			let e = await this.hass.callApi("GET", "ha_cem/status");
			if (n = "The integration returned an unsupported API response. If you just updated it, restart Home Assistant and reopen this panel.", !Se(e)) throw Error("Unsupported status schema");
			n = "Camera discovery data could not be loaded. Refresh discovery to retry.";
			let [r, i, a, o, s] = await Promise.all([
				this.api("discovery?limit=200"),
				this.api("drafts"),
				this.api("settings"),
				this.api("rules"),
				this.api("library")
			]);
			for (; r.next_offset !== null;) {
				let e = await this.api(`discovery?snapshot_id=${encodeURIComponent(r.snapshot_id)}&offset=${r.next_offset}&limit=200`);
				if (e.snapshot_id !== r.snapshot_id || e.generation !== r.generation) throw Error("Discovery changed");
				r.entities.push(...e.entities), r.next_offset = e.next_offset;
			}
			if (t !== this._requestId || !this.isConnected) return;
			this._catalog = r, this._drafts = i.drafts, this._defaults = i.defaults, this._rules = o, this._library = s.items, this._settingsDirty || (this._settings = a, this._settingsEdit = structuredClone(a.values)), this._error = "", this._loading = !1, this._manualRefresh && (this._lastRefresh = (/* @__PURE__ */ new Date()).toLocaleTimeString("en", { hour12: !1 })), await this.openRoute();
		} catch {
			t === this._requestId && this.isConnected && (this._loading = !1, this._refreshFailed = !0, this._error = `${n} Your unsaved edits are retained.`);
		} finally {
			t === this._requestId && (this._refreshing = !1, this._manualRefresh = !1);
		}
	}
	navigate(e) {
		if (e.ctrlKey || e.metaKey || e.altKey || e.shiftKey || e.button !== 0 || (e.preventDefault(), (this._dirty || this._settingsDirty) && !window.confirm("Discard unsaved changes?"))) return;
		this._dirty = !1, this._settingsDirty = !1;
		let t = e.currentTarget;
		this.go(t.pathname.slice(7));
	}
	go(e, t = !1) {
		if (e === this.route.path.replace(/\/$/, "")) return;
		this._internalRoute = !0;
		let n = t ? history.state : { from: location.pathname + location.search + location.hash };
		history[t ? "replaceState" : "pushState"](n, "", `/ha-cem${e}`), window.dispatchEvent(new CustomEvent("location-changed", { detail: { replace: t } }));
	}
	goBack() {
		if ((this._dirty || this._settingsDirty) && !window.confirm("Discard unsaved changes?")) return;
		this._dirty = !1, this._settingsDirty = !1;
		let e = history.state?.from;
		typeof e == "string" && /^\/(?![\\/])/.test(e) ? history.back() : (history.replaceState(null, "", "/"), window.dispatchEvent(new CustomEvent("location-changed", { detail: { replace: !0 } })));
	}
	async openRoute() {
		if (!this._defaults) return;
		let e = this.route.path.split("/").filter(Boolean);
		if (e[0] !== "wizard") return;
		let t = e[1] ?? "";
		t && this._draft?.id !== t && this._openingId !== t ? await this.openDraft(t) : !t && !this._profile && this.newDraft();
	}
	newDraft(e = [], t = "") {
		this._defaults && this._catalog && (!this._dirty && !this._settingsDirty || window.confirm("Discard unsaved changes?")) && (this._settingsDirty = !1, this._formEpoch++, this._editRevision++, this._profile = structuredClone(this._defaults), this._draft = void 0, this._baseline = void 0, this._libraryEditing = void 0, this._replay = void 0, this._testEvent = "", this._validation = void 0, this._step = 1, this._dirty = !1, this._message = "", this._profile.group = t, this._profile.entities = structuredClone(this._externalRefs), this._profile.cameras = this._catalog.entities.filter((t) => e.includes(t.id) && t.domain === "camera").map((e) => ({
			ref: K(e),
			capture: K(e),
			live: K(e),
			power: this._settings?.values.power ?? "unknown",
			connection: this._settings?.values.connection ?? "unknown",
			wake_allowed: !1,
			frame_override: 0,
			request_budget: 0,
			request_warning_percent: 80,
			power_status: Ce()
		})), this._profile.primary_camera_id = this._profile.cameras[0]?.ref.id ?? "", this.go("/wizard"));
	}
	async openDraft(e) {
		this._openingId = e;
		let t = ++this._formEpoch;
		try {
			let n = await this.api(`drafts/${encodeURIComponent(e)}`);
			if (t !== this._formEpoch || !this.isConnected) return;
			this._draft = n.draft, this._profile = structuredClone(n.draft.profile), this._baseline = structuredClone(n.draft.profile), this._libraryEditing = void 0, this._replay = void 0, this._validation = n.validation, this._step = n.draft.step, this._dirty = !1, this._message = "Disabled draft reopened and references revalidated.";
		} catch {
			this._error = "Draft unavailable. Refresh the list; missing or changed drafts are not overwritten.";
		} finally {
			t === this._formEpoch && (this._openingId = "");
		}
	}
	async save(e = !1) {
		if (!this._profile || this._busy) return;
		this._busy = !0;
		let t = this._editRevision, n = this._formEpoch;
		try {
			let r = await this.api("drafts", "POST", {
				...!e && this._draft ? {
					id: this._draft.id,
					revision: this._draft.revision
				} : { revision: 0 },
				profile: this._profile,
				step: this._step,
				is_template: e || (this._draft?.is_template ?? !1)
			});
			if (n !== this._formEpoch || !this.isConnected) return;
			this._draft = r.draft, this._baseline = structuredClone(r.draft.profile), this._validation = r.validation, t === this._editRevision && (this._profile = structuredClone(r.draft.profile), this._dirty = !1), this._message = this._dirty ? "Saved the submitted revision. Your later edits are still unsaved." : `Saved ${r.draft.is_template ? "template" : "disabled draft"}, revision ${r.draft.revision}. Nothing activated.`, this._error = "", this.go(`/wizard/${r.draft.id}`, !0), await this.refresh();
		} catch {
			this._error = "Save failed. The draft may have changed in another session or contain invalid fields. Your edits are retained; reopen a saved revision before retrying a conflict.";
		} finally {
			this._busy = !1;
		}
	}
	async validate() {
		if (!this._profile) return;
		let e = this._profile;
		try {
			let t = await this.api("validate", "POST", {
				profile: e,
				id: this._draft?.id ?? ""
			});
			e === this._profile && (this._validation = t);
		} catch {
			this._error = "Validation failed. Check field values and refresh discovery; nothing was activated.";
		}
	}
	async simulate(e) {
		if (!this._profile || this._replayBusy) return;
		let t = this._profile, n = this._formEpoch;
		this._replayBusy = !0, this._replay = void 0;
		try {
			let r = await this.api("simulate", "POST", {
				...e,
				profile: t
			});
			n === this._formEpoch && t === this._profile && (this._replay = r, this._error = "");
		} catch {
			n === this._formEpoch && (this._error = "Dry run failed. Check references, trigger settings, sample order and the time range.");
		} finally {
			this._replayBusy = !1;
		}
	}
	async changeRule(e, t, n) {
		if (this._busy || e === "apply" && (!this._draft || this._dirty)) return;
		let r = n?.id ?? this._draft?.id;
		if (!r) return;
		let i = {
			apply: "Commit the saved draft as a new evaluation rule revision?",
			mode: t === "evaluate" ? "Enable passive evaluation of this committed revision?" : t === "operate" ? "Enable camera capture and notification delivery for this committed rule?" : `Set this rule to ${t}?`,
			restore: "Restore the previous revision as disabled?",
			delete: "Delete this evaluation rule? The editable draft will remain."
		}[e];
		if (window.confirm(i)) {
			this._busy = !0;
			try {
				await this.api("rules", "POST", {
					id: r,
					revision: n?.revision ?? 0,
					draft_revision: this._draft?.revision ?? 0,
					operation: e,
					mode: t,
					confirmed: !0
				}), this._error = "", this._message = "Evaluation rule updated.", await this.refresh();
			} catch {
				this._error = "Rule update failed. Check validation or refresh a changed revision. The previous rule is preserved.";
			} finally {
				this._busy = !1;
			}
		}
	}
	async eventTest(e, t = "") {
		if (this._profile && !this._busy && window.confirm(e === "snapshot" ? "Capture a test snapshot from the primary camera?" : `Submit a labeled test ${e} notification to the selected destination?`)) {
			this._busy = !0;
			try {
				let n = await this.api("event_test", "POST", {
					kind: e,
					target: t,
					profile: this._profile,
					confirmed: !0,
					...e !== "snapshot" && this._testEvent ? { event_id: this._testEvent } : {}
				});
				e === "snapshot" && (this._testEvent = n.event_id);
				let r = n.attempts?.at(-1)?.outcome.replaceAll("_", " ");
				this._message = e === "snapshot" ? "Test capture queued. Open the test event for its result." : `Test ${e}: ${r ?? "no attempt"}.`, this._error = "";
			} catch {
				this._error = "Test could not run. Check camera power, adapter, destination readiness and the saved test event.";
			} finally {
				this._busy = !1;
			}
		}
	}
	openPauses(e, t) {
		this._pauseTarget = {
			scope: e,
			id: t
		}, this.go("/pauses");
	}
	openLibraryItem(e, t = "camera") {
		let n = this._formEpoch;
		if (this.newDraft(), n === this._formEpoch || !this._profile) return;
		this._libraryEditing = e;
		let r = e?.kind ?? t;
		this._step = r === "camera" ? 2 : 8, e?.kind === "camera" ? (this._profile.cameras = [structuredClone(e.value)], this._profile.primary_camera_id = e.value.ref.id) : e?.kind === "recipient" && (this._profile.notifications = structuredClone(e.value));
	}
	async saveLibrary(e) {
		if (this._busy) return;
		let t = this._libraryEditing, n = this._formEpoch;
		this._busy = !0;
		try {
			let r = await this.api("library", "POST", {
				...e,
				...t ? {
					id: t.id,
					revision: t.revision
				} : {}
			});
			if (n !== this._formEpoch) return;
			t && (this._libraryEditing = r.item, this._dirty = !1), this._message = `Reusable ${e.kind} configuration saved.`, this._error = "", await this.refresh();
		} catch {
			this._error = "Configuration could not be saved. Check the fields and reload if another session updated it.";
		} finally {
			this._busy = !1;
		}
	}
	async deleteLibrary(e) {
		if (window.confirm(`Delete reusable configuration “${e.name}”?`)) try {
			await this.api("library", "DELETE", {
				id: e.id,
				revision: e.revision
			}), await this.refresh();
		} catch {
			this._error = "Configuration could not be deleted. Refresh before retrying.";
		}
	}
	rulesView() {
		return j`<h2>Rules</h2><p>Passive evaluation shows matches. Capture and delivery require separate confirmation.</p>
      <button class="primary" @click=${() => this.newDraft()}>${W("playlist-plus")}Create Monitoring Profile</button>
      ${this._rules.rules.length ? this._rules.rules.map((e) => {
			let t = this._drafts.find((t) => t.id === e.id);
			return j`<article class="card"><h3>${e.name}</h3>
          <p>Rule revision ${e.revision} · ${e.status.replaceAll("_", " ")} · from draft revision ${e.draft_revision}</p>
          ${t && t.revision !== e.draft_revision ? j`<p>Draft revision ${t.revision} is staged.</p>` : ""}
          <div class="buttons"><a class="action" href=${`/ha-cem/wizard/${e.id}`} @click=${this.navigate}>${W("pencil")}Edit staged draft</a>
          ${e.mode === "evaluate" ? "" : j`<button ?disabled=${this._busy} @click=${() => void this.changeRule("mode", "evaluate", e)}>${W("play")}Enable evaluation</button>`}
          ${e.mode === "operate" ? "" : j`<button ?disabled=${this._busy} @click=${() => void this.changeRule("mode", "operate", e)}>${W("camera-plus")}Enable capture and delivery</button>`}
          ${e.mode === "disabled" ? "" : j`<button ?disabled=${this._busy} @click=${() => void this.changeRule("mode", "disabled", e)}>${W("stop")}Disable evaluation</button>`}
          ${e.mode === "maintenance" ? "" : j`<button ?disabled=${this._busy} @click=${() => void this.changeRule("mode", "maintenance", e)}>${W("wrench")}Enter maintenance</button>`}
          <button @click=${() => this.openPauses("profile", e.id)}>${W("pause")}Pause notifications</button>
          <a class="action" href=${`/ha-cem/events/${e.id}`}>${W("archive-outline")}Open archive</a>
          <button ?disabled=${!e.can_restore || this._busy} @click=${() => void this.changeRule("restore", "disabled", e)}>${W("restore")}Restore previous revision</button>
          <button ?disabled=${this._busy} @click=${() => void this.changeRule("delete", "disabled", e)}>${W("delete-outline")}Delete rule</button></div>
        </article>`;
		}) : j`<p>No committed evaluation rules. Commit a saved draft in Wizard step 12.</p>`}
      <section><h3>Recent evaluation matches</h3><p>This list resets when Home Assistant reloads the integration.</p>
      ${this._rules.recent.length ? this._rules.recent.map((e) => j`<article><p>${this._rules.rules.find((t) => t.id === e.rule_id)?.name ?? "Rule"} · ${e.timestamp} · ${e.camera_ids?.length} camera(s)</p>
        <p>${e.sources?.map((e) => e.label).join(", ")}</p></article>`) : j`<p>No matches in this session.</p>`}</section>`;
	}
	libraryView() {
		return j`<h2>Reusable Configurations</h2>
      <p>Reuse named camera settings and recipient plans in the Wizard. Imported values become part of the draft revision.</p>
      <div class="buttons"><button @click=${() => this.openLibraryItem(void 0, "camera")}>${W("camera-plus")}New camera configuration</button><button @click=${() => this.openLibraryItem(void 0, "recipient")}>${W("account-plus-outline")}New recipient configuration</button></div>
      ${this._library.length ? this._library.map((e) => j`<article class="card"><h3>${e.name}</h3><p>${e.kind} · revision ${e.revision}</p>
      <div class="buttons"><button @click=${() => this.openLibraryItem(e)}>${W("pencil")}Edit configuration</button><button @click=${() => void this.deleteLibrary(e)}>${W("delete-outline")}Delete configuration</button></div></article>`) : j`<p>No reusable configurations.</p>`}`;
	}
	locationsView() {
		let e = /* @__PURE__ */ new Map();
		for (let t of this._drafts) {
			if (!t.site || t.is_template) continue;
			let n = e.get(t.site) ?? [];
			n.push(t), e.set(t.site, n);
		}
		return j`<h2>Locations</h2>${e.size ? [...e].sort(([e], [t]) => e.localeCompare(t)).map(([e, t]) => j`
      <section><h3>${e}</h3><div class="buttons">
        <a href=${`/ha-cem/health?site=${encodeURIComponent(e)}`}>Open site health</a>
        <a href=${`/ha-cem/events?site=${encodeURIComponent(e)}`}>Open site archive</a>
      </div><ul>${t.map((e) => j`<li><a href=${`/ha-cem/wizard/${e.id}`} @click=${this.navigate}>${e.name || "Untitled profile"}</a></li>`)}</ul></section>`) : j`<p>Assign a site to a monitoring profile in Wizard step 1.</p>`}`;
	}
	async clone(e, t = !1) {
		try {
			let n = await this.api(`drafts/${e.id}`), r = await this.api("drafts", "POST", {
				profile: {
					...n.draft.profile,
					name: `${n.draft.profile.name} (copy)`.slice(0, 120),
					enabled: !1
				},
				step: 1,
				revision: 0,
				is_template: t
			});
			this._dirty = !1, this._profile = void 0, this.go(`/wizard/${r.draft.id}`), await this.refresh();
		} catch {
			this._error = "Copy could not be saved. Refresh the source draft and retry.";
		}
	}
	async removeDraft(e) {
		if (window.confirm(`Delete the disabled ${e.is_template ? "template" : "draft"} “${e.name || "Untitled"}”? No media or device is affected.`)) try {
			await this.api(`drafts/${e.id}`, "DELETE", { revision: e.revision }), await this.refresh();
		} catch {
			this._error = "Deletion failed or the revision changed. Refresh before retrying.";
		}
	}
	listDrafts(e = "all", t) {
		let n = this._drafts.filter((n) => (e !== "templates" || n.is_template) && (t === void 0 || n.group === t));
		return j`${n.length ? n.map((e) => j`<article class="card"><h3>${e.name || "Untitled draft"}</h3>
      <p>${e.is_template ? "Template" : "Disabled draft"} • ${e.camera_count} camera(s) • step ${e.step}/12 • revision ${e.revision}${e.group ? ` • group ${e.group}` : ""}</p>
      <div class="buttons"><a class="action" href=${`/ha-cem/wizard/${e.id}`} @click=${this.navigate}>${W("folder-open-outline")}Open ${e.is_template ? "template" : "draft"}</a>
      <button @click=${() => void this.clone(e)}>${W("content-copy")}Clone / use template</button><button @click=${() => void this.clone(e, !0)}>${W("content-duplicate")}Copy as template</button><button ?disabled=${this._rules.rules.some((t) => t.id === e.id)} @click=${() => void this.removeDraft(e)}>${W("delete-outline")}Delete disabled draft</button></div></article>`) : j`<p>No saved ${e === "templates" ? "templates" : "drafts"} yet.</p>`}`;
	}
	entityCard(e, t = !1) {
		let n = this._catalog.devices.find((t) => t.id === e.device_id), r = this._catalog.areas.find((t) => t.id === e.area_id);
		return j`<article class="card"><h3>${e.name}</h3><p>${e.entity_id} • ${e.state ?? "No state"} ${e.flags.map((e) => j`<span class="badge">${e}</span>`)}</p>
      <p>${n ? `${n.name} • ${n.manufacturer} ${n.model}` : "No registered device"} • ${e.integration} • ${r?.name ?? "No area"}</p>
      <p class="muted">Registry identity: ${e.id.startsWith("registry:") ? "Stable" : "State-only fallback; renames cannot be tracked"}. Metadata only; device/capture capabilities unverified.</p>
      ${t ? j`<ha-cem-camera-preview .entity=${e} .api=${this.viewApi}></ha-cem-camera-preview>` : ""}
      ${e.domain === "camera" ? j`<div class="buttons"><button class="primary" @click=${() => this.newDraft([e.id])}>${W("playlist-plus")}Create profile for ${e.name}</button><button @click=${() => {
			this._cameraIds = [e.id], this.go("/related");
		}}>${W("link-variant")}Show related entities</button><button @click=${() => this.openPauses("camera", e.id)}>${W("pause")}Pause notifications</button></div>` : ""}
      <details><summary>Metadata and registered actions</summary><p>${e.category || "No category"} • supported features ${e.supported_features}</p><pre>${JSON.stringify(e.attributes, null, 2)}</pre><p>${e.actions.join(", ") || "No registered domain actions"}. Not executable from this view.</p></details></article>`;
	}
	camerasView() {
		let e = this._catalog.entities.filter((e) => e.domain === "camera" && `${e.name} ${e.entity_id} ${e.integration}`.toLowerCase().includes(this._query.toLowerCase()));
		return j`<h2>Cameras</h2><p>Separate streams and NVR channels appear as separate camera entities. Preview still requests one image on demand from a local, mains-powered camera.</p>${this.search()}
      ${e.length ? Z(e.slice(0, this._limit), (e) => e.id, (e) => this.entityCard(e, !0)) : j`<p>No matching cameras discovered. Configure camera providers through Home Assistant; this integration does not scan the network.</p>`}
      ${e.length > this._limit ? j`<button @click=${() => this._limit += 50}>${W("chevron-down")}Show more cameras (${e.length} total matches)</button>` : ""}`;
	}
	search() {
		return j`<label class="field">Search metadata<input type="search" .value=${this._query} @input=${(e) => {
			this._query = e.target.value, this._limit = 50;
		}}></label>`;
	}
	relatedView() {
		let e = this._catalog, t = e.entities.filter((e) => this._cameraIds.includes(e.id)), n = Te(e, this._cameraIds);
		return j`<h2>Related Entities</h2><p>Choose cameras to inspect every same-device domain and separately labeled suggestions. Checked sensor references are used only if you create and save a draft.</p>
      <ha-cem-entity-picker title="Cameras to inspect" .rows=${e.entities.filter((e) => e.domain === "camera")} .selected=${t.map(K)} @entity-toggle=${(e) => {
			let t = e.detail.id;
			this._cameraIds = this._cameraIds.includes(t) ? this._cameraIds.filter((e) => e !== t) : [...this._cameraIds, t];
		}}></ha-cem-entity-picker>
      <section><h3>All same-device entities (${n.same.length})</h3>${n.same.map((e) => this.entityCard(e))}${n.same.length ? "" : j`<p>No same-device association for the selected references.</p>`}</section>
      <section><h3>Related-device suggestions (${n.suggestions.length})</h3>${n.suggestions.map(({ entity: e, provenance: t }) => j`<div class="entity"><strong>${e.name}</strong> — ${e.entity_id}<p>${t.join("; ")} — suggestion, not same-device</p></div>`)}</section>
      <button class="primary" @click=${() => this.newDraft(this._cameraIds)}>${W("playlist-plus")}Create profile from inspected cameras</button>`;
	}
	recipientsView() {
		let e = this._catalog;
		return j`<h2>Notification Recipients</h2><p>Registered Mobile App devices and usable action/entity destinations are separate. No phone platform, delivery or JPEG attachment support is inferred.</p>
      <section><h3>Mobile App device registrations</h3>${e.mobile_devices.map((e) => j`<p>${e.name} — ${e.manufacturer} ${e.model} • mapping to an action requires confirmation in the Wizard</p>`)}${e.mobile_devices.length ? "" : j`<p>No registered Mobile App devices.</p>`}</section>
      <section><h3>Discovered destinations</h3>${e.recipients.map((e) => j`<div class="entity"><strong>${e.name}</strong><p>${e.kind} • ${e.usable ? "Registered destination" : "Unavailable"} • platform unknown • delivery/attachments unverified</p></div>`)}${e.recipients.length ? "" : j`<p>No notify destinations registered. Existing generic notify and SMTP destinations appear when available.</p>`}</section>
      <button class="primary" @click=${() => this.newDraft()}>${W("playlist-plus")}Create Monitoring Profile</button><p>Test notifications in the Wizard. <a href="/config/integrations">Manage notification integrations in Home Assistant</a></p>`;
	}
	settingsView() {
		if (!this._settingsEdit) return j`<p>Loading defaults…</p>`;
		let e = (e, t) => {
			this._settingsEdit = {
				...this._settingsEdit,
				[e]: t
			}, this._settingsDirty = !0;
		};
		return j`<h2>Settings</h2><p>Defaults apply only to new drafts. Existing drafts retain their explicit saved values. These settings do not enable monitoring.</p><section><div class="grid">
      ${[
			[
				"pause_hours",
				"Default pause hours",
				1,
				24
			],
			[
				"retention_days",
				"New draft retention days",
				1,
				3650
			],
			[
				"offline_seconds",
				"Default offline threshold seconds",
				30,
				86400
			]
		].map(([t, n, r, i]) => j`<label class="field">${n}<input type="number" min=${r} max=${i} .value=${String(this._settingsEdit[t])} @change=${(n) => {
			let r = n.target;
			r.reportValidity() && e(t, Number(r.value));
		}}></label>`)}
      ${[
			["power", [
				"unknown",
				"mains",
				"battery",
				"solar"
			]],
			["connection", [
				"unknown",
				"local_direct",
				"local_hub",
				"cloud",
				"hybrid"
			]],
			["mode", ["quick", "advanced"]]
		].map(([t, n]) => j`<label class="field">Default ${t}<select .value=${this._settingsEdit[t]} @change=${(n) => e(t, n.target.value)}>${n.map((e) => j`<option value=${e} .selected=${this._settingsEdit[t] === e}>${e.replaceAll("_", " ")}</option>`)}</select></label>`)}
      </div><button class="primary" @click=${() => void this.saveSettings()}>${W("content-save-outline")}Save global defaults</button><p><a href="/ha-cem/storage" @click=${this.navigate}>Manage archive retention and quota</a></p></section>`;
	}
	async saveSettings() {
		if (!this._settings || !this._settingsEdit) return;
		let e = this._settingsEdit;
		try {
			this._settings = await this.api("settings", "POST", {
				revision: this._settings.revision,
				values: e
			}), this._settingsEdit === e && (this._settingsDirty = !1), this._message = this._settingsDirty ? "Submitted defaults saved; later edits remain unsaved." : "Global defaults saved for new disabled drafts.", this._error = "", await this.refresh();
		} catch {
			this._error = "Settings could not be saved. Values may be invalid or another session changed the revision. Your edits remain here.";
		}
	}
	body() {
		let e = this.route.path.split("/").filter(Boolean)[0] ?? "";
		if (!this._catalog) return j`<p role="status">${this._loading ? "Loading discovery…" : "Discovery is not available. Refresh to retry."}</p>`;
		switch (e) {
			case "cameras": return this.camerasView();
			case "related": return this.relatedView();
			case "sensors": return j`<h2>Sensors & external entities</h2><p>All domains are available, including arbitrary external helpers and controls. Selection only stages references for your next profile.</p>
        <ha-cem-entity-picker title="External entities" .rows=${this._catalog.entities} .selected=${this._externalRefs} @entity-toggle=${(e) => {
				let t = e.detail;
				this._externalRefs = this._externalRefs.some((e) => e.id === t.id) ? this._externalRefs.filter((e) => e.id !== t.id) : [...this._externalRefs, K(t)];
			}}></ha-cem-entity-picker>
        <button class="primary" @click=${() => this.newDraft()}>${W("playlist-plus")}Create profile with selected references</button>`;
			case "recipients": return this.recipientsView();
			case "rules": return this.rulesView();
			case "event":
			case "events": {
				let t = this.route.path.split("/").filter(Boolean)[1] ?? "";
				return j`<ha-cem-event-view .api=${this.viewApi} .eventId=${e === "event" ? t : ""} .ruleId=${e === "events" ? t : ""} .generation=${this._catalog.generation}></ha-cem-event-view>`;
			}
			case "library": return this.libraryView();
			case "locations": return this.locationsView();
			case "health": return j`<ha-cem-health-view .api=${this.viewApi} .recipients=${this._catalog.recipients} .generation=${this._catalog.generation}></ha-cem-health-view>`;
			case "storage": return j`<ha-cem-storage-view .api=${this.viewApi} .discoveredCameras=${this._catalog.entities.filter((e) => e.domain === "camera")}></ha-cem-storage-view>`;
			case "settings": return this.settingsView();
			case "drafts": return j`<h2>Saved disabled drafts</h2>${this.listDrafts()}`;
			case "templates": return j`<h2>Reusable templates</h2><p>Templates store references and configuration only. Use a copy to create a disabled profile draft.</p>${this.listDrafts("templates")}`;
			case "groups": return j`<h2>Groups</h2><p>Named groups come from saved drafts, without combining NVR channels automatically.</p>${[...new Set(this._drafts.map((e) => e.group))].map((e) => j`<section><h3>${e || "Ungrouped"}</h3><button @click=${() => this.newDraft([], e)}>${W("playlist-plus")}Create profile in group</button>${this.listDrafts("all", e)}</section>`)}${this._drafts.length ? "" : j`<p>No saved groups. Set a group name in the Wizard.</p>`}`;
			case "pauses": return j`<ha-cem-pause-view .api=${this.viewApi} .catalog=${this._catalog} .target=${this._pauseTarget} .generation=${this._catalog.generation} .hours=${this._settings?.values.pause_hours ?? 4}></ha-cem-pause-view>`;
			case "wizard": return this._profile ? j`<ha-cem-wizard .profile=${this._profile} .catalog=${this._catalog} .step=${this._step} .validation=${this._validation} .baseline=${this._baseline} .busy=${this._busy} .isTemplate=${this._draft?.is_template ?? !1} .cameraDefaults=${this._settings?.values}
        .library=${this._library} .libraryEditing=${this._libraryEditing} .replay=${this._replay} .replayBusy=${this._replayBusy} .canApply=${!(!this._draft || this._draft.is_template || this._dirty)} .api=${this.viewApi}
        .testEvent=${this._testEvent} @test-event=${(e) => void this.eventTest(e.detail.kind, e.detail.target)}
        @profile-change=${(e) => {
				this._profile = e.detail, this._editRevision++, this._dirty = !0, this._validation = void 0, this._replay = void 0;
			}}
        @step-change=${(e) => {
				this._step = e.detail, this._step >= 11 && this.validate();
			}}
        @simulate-rule=${(e) => void this.simulate(e.detail)}
        @clear-replay=${() => {
				this._replay = void 0;
			}}
        @save-resource=${(e) => void this.saveLibrary(e.detail)}
        @commit-rule=${() => {
				let e = this._rules.rules.find((e) => e.id === this._draft?.id);
				this.changeRule("apply", e?.mode ?? "disabled", e);
			}}
        @save-draft=${(e) => void this.save(e.detail.asTemplate)}
        @validate-draft=${() => void this.validate()}
        @cancel-wizard=${() => {
				(!this._dirty || window.confirm("Discard unsaved changes?")) && (this._dirty = !1, this._profile = void 0, this.go("/drafts"));
			}}></ha-cem-wizard>` : j`<p role="status">Loading draft…</p>`;
			case "": return j`<h2>Overview</h2><div class="grid">${[
				[
					this._catalog.entities.filter((e) => e.domain === "camera").length,
					"Cameras",
					"/cameras"
				],
				[
					this._catalog.entities.length,
					"Entities",
					"/sensors"
				],
				[
					this._catalog.recipients.length,
					"Destinations",
					"/recipients"
				],
				[
					this._drafts.length,
					"Disabled drafts / templates",
					"/drafts"
				]
			].map(([e, t, n]) => j`<article class="card"><div class="stat">${e}</div><a href=${`/ha-cem${n}`} @click=${this.navigate}>${t}</a></article>`)}</div>
        <section><h3>Discovery and evaluation rules</h3><p>Use the Wizard to create a draft, check its signals and commit a revision for passive evaluation.</p><button class="primary" @click=${() => this.newDraft()}>${W("playlist-plus")}Create Monitoring Profile</button></section>${this.listDrafts()}`;
			default: return j`<h2>Page not available</h2><a href="/ha-cem" @click=${this.navigate}>Back to Overview</a>`;
		}
	}
	render() {
		if (!this.hass) return j`<main role="status">Waiting for Home Assistant…</main>`;
		if (!this.hass.user.is_admin) return j`<main role="alert">Administrator access required.</main>`;
		let e = this.route.path.split("/").filter(Boolean)[0] ?? "";
		return j`<header>
      <button type="button" aria-label="Back to previous page" title="Back" @click=${this.goBack}>${W("arrow-left")}</button>
      ${this.narrow ? j`<button type="button" aria-label="Open sidebar" @click=${() => this.dispatchEvent(new CustomEvent("hass-toggle-menu", {
			bubbles: !0,
			composed: !0
		}))}>${W("menu")}</button>` : ""}
      <h1>Camera Event Manager</h1>
    </header>
      <main><p class="muted">Administrator access · Passive rule evaluation · Capture and delivery require explicit enablement</p>
        <div class="row"><button ?disabled=${this._manualRefresh} @click=${() => void this.refresh(!0)}>${W("refresh")}Refresh discovery</button><button class="primary" @click=${() => this.newDraft()}>${W("playlist-plus")}Create Monitoring Profile</button><span role="status">${this._manualRefresh ? "Refreshing discovery…" : this._refreshFailed ? "Discovery refresh failed" : this._catalog ? "Discovery ready" : "Loading discovery…"}${this._lastRefresh && !this._manualRefresh && !this._refreshFailed ? ` • Refreshed at ${this._lastRefresh}` : ""}${this._dirty ? " • Unsaved draft changes" : ""}</span></div>
        ${this._error ? j`<p class="notice error" role="alert">${this._error}</p>` : ""}${this._message ? j`<p class="notice" role="status">${this._message}</p>` : ""}
        <nav aria-label="Camera Event Manager views">${Xe.map(([t, n, r]) => j`<a href=${`/ha-cem${t ? `/${t}` : ""}`} aria-current=${e === t ? "page" : "false"} @click=${this.navigate}>${W(r)}${n}</a>`)}</nav>
        ${this.body()}
      </main>`;
	}
};
customElements.get("ha-cem-panel") || customElements.define("ha-cem-panel", Ze);
export { Ze as HaCemPanel };
