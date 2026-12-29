var ut=Object.defineProperty;var dt=(f,t,e)=>t in f?ut(f,t,{enumerable:!0,configurable:!0,writable:!0,value:e}):f[t]=e;var g=(f,t,e)=>dt(f,typeof t!="symbol"?t+"":t,e);import{f as z,O as pt,B as he,F as Z,j as D,U as be,V as R,k as ae,H as ie,N as mt,l as gt,R as vt,m as wt,n as bt,o as Mt,p as xt,q as yt,A as Ze,r as St,s as Tt,t as Ct,c as A,u as T,i as $,e as K,v as Q,W as At,a as Oe,P as _t,I as J,w as zt,h as ee,D as re,b as Pt,C as Rt,S as Et,x as Ke,y as kt,z as Bt,J as Me,K as It,G as L,M as ne,Q as Je,X as Ee,Y as xe,Z as Ue,_ as et,E as tt,L as Ut,$ as le,a0 as Ft,a1 as ke,a2 as Fe,a3 as st,d as k,T as Dt,a4 as ye,a5 as ot,g as ce,a6 as at,a7 as Be,a8 as Le,a9 as Gt,aa as it,ab as Nt,ac as Ot,ad as Lt,ae as Ht,af as Wt,ag as rt,ah as Vt,ai as He,aj as $t,ak as Qt}from"./letterforms-CyH6q640.js";const we={name:"CopyShader",uniforms:{tDiffuse:{value:null},opacity:{value:1}},vertexShader:`

		varying vec2 vUv;

		void main() {

			vUv = uv;
			gl_Position = projectionMatrix * modelViewMatrix * vec4( position, 1.0 );

		}`,fragmentShader:`

		uniform float opacity;

		uniform sampler2D tDiffuse;

		varying vec2 vUv;

		void main() {

			vec4 texel = texture2D( tDiffuse, vUv );
			gl_FragColor = opacity * texel;


		}`};class se{constructor(){this.isPass=!0,this.enabled=!0,this.needsSwap=!0,this.clear=!1,this.renderToScreen=!1}setSize(){}render(){console.error("THREE.Pass: .render() must be implemented in derived pass.")}dispose(){}}const Xt=new pt(-1,1,1,-1,0,1);class Yt extends he{constructor(){super(),this.setAttribute("position",new Z([-1,3,0,-1,-1,0,3,-1,0],3)),this.setAttribute("uv",new Z([0,2,0,0,2,0],2))}}const jt=new Yt;class De{constructor(t){this._mesh=new z(jt,t)}dispose(){this._mesh.geometry.dispose()}render(t){t.render(this._mesh,Xt)}get material(){return this._mesh.material}set material(t){this._mesh.material=t}}class qt extends se{constructor(t,e="tDiffuse"){super(),this.textureID=e,this.uniforms=null,this.material=null,t instanceof D?(this.uniforms=t.uniforms,this.material=t):t&&(this.uniforms=be.clone(t.uniforms),this.material=new D({name:t.name!==void 0?t.name:"unspecified",defines:Object.assign({},t.defines),uniforms:this.uniforms,vertexShader:t.vertexShader,fragmentShader:t.fragmentShader})),this._fsQuad=new De(this.material)}render(t,e,s){this.uniforms[this.textureID]&&(this.uniforms[this.textureID].value=s.texture),this._fsQuad.material=this.material,this.renderToScreen?(t.setRenderTarget(null),this._fsQuad.render(t)):(t.setRenderTarget(e),this.clear&&t.clear(t.autoClearColor,t.autoClearDepth,t.autoClearStencil),this._fsQuad.render(t))}dispose(){this.material.dispose(),this._fsQuad.dispose()}}class We extends se{constructor(t,e){super(),this.scene=t,this.camera=e,this.clear=!0,this.needsSwap=!1,this.inverse=!1}render(t,e,s){const o=t.getContext(),a=t.state;a.buffers.color.setMask(!1),a.buffers.depth.setMask(!1),a.buffers.color.setLocked(!0),a.buffers.depth.setLocked(!0);let i,c;this.inverse?(i=0,c=1):(i=1,c=0),a.buffers.stencil.setTest(!0),a.buffers.stencil.setOp(o.REPLACE,o.REPLACE,o.REPLACE),a.buffers.stencil.setFunc(o.ALWAYS,i,4294967295),a.buffers.stencil.setClear(c),a.buffers.stencil.setLocked(!0),t.setRenderTarget(s),this.clear&&t.clear(),t.render(this.scene,this.camera),t.setRenderTarget(e),this.clear&&t.clear(),t.render(this.scene,this.camera),a.buffers.color.setLocked(!1),a.buffers.depth.setLocked(!1),a.buffers.color.setMask(!0),a.buffers.depth.setMask(!0),a.buffers.stencil.setLocked(!1),a.buffers.stencil.setFunc(o.EQUAL,1,4294967295),a.buffers.stencil.setOp(o.KEEP,o.KEEP,o.KEEP),a.buffers.stencil.setLocked(!0)}}class Zt extends se{constructor(){super(),this.needsSwap=!1}render(t){t.state.buffers.stencil.setLocked(!1),t.state.buffers.stencil.setTest(!1)}}class Kt{constructor(t,e){if(this.renderer=t,this._pixelRatio=t.getPixelRatio(),e===void 0){const s=t.getSize(new R);this._width=s.width,this._height=s.height,e=new ae(this._width*this._pixelRatio,this._height*this._pixelRatio,{type:ie}),e.texture.name="EffectComposer.rt1"}else this._width=e.width,this._height=e.height;this.renderTarget1=e,this.renderTarget2=e.clone(),this.renderTarget2.texture.name="EffectComposer.rt2",this.writeBuffer=this.renderTarget1,this.readBuffer=this.renderTarget2,this.renderToScreen=!0,this.passes=[],this.copyPass=new qt(we),this.copyPass.material.blending=mt,this.clock=new gt}swapBuffers(){const t=this.readBuffer;this.readBuffer=this.writeBuffer,this.writeBuffer=t}addPass(t){this.passes.push(t),t.setSize(this._width*this._pixelRatio,this._height*this._pixelRatio)}insertPass(t,e){this.passes.splice(e,0,t),t.setSize(this._width*this._pixelRatio,this._height*this._pixelRatio)}removePass(t){const e=this.passes.indexOf(t);e!==-1&&this.passes.splice(e,1)}isLastEnabledPass(t){for(let e=t+1;e<this.passes.length;e++)if(this.passes[e].enabled)return!1;return!0}render(t){t===void 0&&(t=this.clock.getDelta());const e=this.renderer.getRenderTarget();let s=!1;for(let o=0,a=this.passes.length;o<a;o++){const i=this.passes[o];if(i.enabled!==!1){if(i.renderToScreen=this.renderToScreen&&this.isLastEnabledPass(o),i.render(this.renderer,this.writeBuffer,this.readBuffer,t,s),i.needsSwap){if(s){const c=this.renderer.getContext(),l=this.renderer.state.buffers.stencil;l.setFunc(c.NOTEQUAL,1,4294967295),this.copyPass.render(this.renderer,this.writeBuffer,this.readBuffer,t),l.setFunc(c.EQUAL,1,4294967295)}this.swapBuffers()}We!==void 0&&(i instanceof We?s=!0:i instanceof Zt&&(s=!1))}}this.renderer.setRenderTarget(e)}reset(t){if(t===void 0){const e=this.renderer.getSize(new R);this._pixelRatio=this.renderer.getPixelRatio(),this._width=e.width,this._height=e.height,t=this.renderTarget1.clone(),t.setSize(this._width*this._pixelRatio,this._height*this._pixelRatio)}this.renderTarget1.dispose(),this.renderTarget2.dispose(),this.renderTarget1=t,this.renderTarget2=t.clone(),this.writeBuffer=this.renderTarget1,this.readBuffer=this.renderTarget2}setSize(t,e){this._width=t,this._height=e;const s=this._width*this._pixelRatio,o=this._height*this._pixelRatio;this.renderTarget1.setSize(s,o),this.renderTarget2.setSize(s,o);for(let a=0;a<this.passes.length;a++)this.passes[a].setSize(s,o)}setPixelRatio(t){this._pixelRatio=t,this.setSize(this._width,this._height)}dispose(){this.renderTarget1.dispose(),this.renderTarget2.dispose(),this.copyPass.dispose()}}const pe={name:"OutputShader",uniforms:{tDiffuse:{value:null},toneMappingExposure:{value:1}},vertexShader:`
		precision highp float;

		uniform mat4 modelViewMatrix;
		uniform mat4 projectionMatrix;

		attribute vec3 position;
		attribute vec2 uv;

		varying vec2 vUv;

		void main() {

			vUv = uv;
			gl_Position = projectionMatrix * modelViewMatrix * vec4( position, 1.0 );

		}`,fragmentShader:`

		precision highp float;

		uniform sampler2D tDiffuse;

		#include <tonemapping_pars_fragment>
		#include <colorspace_pars_fragment>

		varying vec2 vUv;

		void main() {

			gl_FragColor = texture2D( tDiffuse, vUv );

			// tone mapping

			#ifdef LINEAR_TONE_MAPPING

				gl_FragColor.rgb = LinearToneMapping( gl_FragColor.rgb );

			#elif defined( REINHARD_TONE_MAPPING )

				gl_FragColor.rgb = ReinhardToneMapping( gl_FragColor.rgb );

			#elif defined( CINEON_TONE_MAPPING )

				gl_FragColor.rgb = CineonToneMapping( gl_FragColor.rgb );

			#elif defined( ACES_FILMIC_TONE_MAPPING )

				gl_FragColor.rgb = ACESFilmicToneMapping( gl_FragColor.rgb );

			#elif defined( AGX_TONE_MAPPING )

				gl_FragColor.rgb = AgXToneMapping( gl_FragColor.rgb );

			#elif defined( NEUTRAL_TONE_MAPPING )

				gl_FragColor.rgb = NeutralToneMapping( gl_FragColor.rgb );

			#elif defined( CUSTOM_TONE_MAPPING )

				gl_FragColor.rgb = CustomToneMapping( gl_FragColor.rgb );

			#endif

			// color space

			#ifdef SRGB_TRANSFER

				gl_FragColor = sRGBTransferOETF( gl_FragColor );

			#endif

		}`};class Jt extends se{constructor(){super(),this.isOutputPass=!0,this.uniforms=be.clone(pe.uniforms),this.material=new vt({name:pe.name,uniforms:this.uniforms,vertexShader:pe.vertexShader,fragmentShader:pe.fragmentShader}),this._fsQuad=new De(this.material),this._outputColorSpace=null,this._toneMapping=null}render(t,e,s){this.uniforms.tDiffuse.value=s.texture,this.uniforms.toneMappingExposure.value=t.toneMappingExposure,(this._outputColorSpace!==t.outputColorSpace||this._toneMapping!==t.toneMapping)&&(this._outputColorSpace=t.outputColorSpace,this._toneMapping=t.toneMapping,this.material.defines={},wt.getTransfer(this._outputColorSpace)===bt&&(this.material.defines.SRGB_TRANSFER=""),this._toneMapping===Mt?this.material.defines.LINEAR_TONE_MAPPING="":this._toneMapping===xt?this.material.defines.REINHARD_TONE_MAPPING="":this._toneMapping===yt?this.material.defines.CINEON_TONE_MAPPING="":this._toneMapping===Ze?this.material.defines.ACES_FILMIC_TONE_MAPPING="":this._toneMapping===St?this.material.defines.AGX_TONE_MAPPING="":this._toneMapping===Tt?this.material.defines.NEUTRAL_TONE_MAPPING="":this._toneMapping===Ct&&(this.material.defines.CUSTOM_TONE_MAPPING=""),this.material.needsUpdate=!0),this.renderToScreen===!0?(t.setRenderTarget(null),this._fsQuad.render(t)):(t.setRenderTarget(e),this.clear&&t.clear(t.autoClearColor,t.autoClearDepth,t.autoClearStencil),this._fsQuad.render(t))}dispose(){this.material.dispose(),this._fsQuad.dispose()}}class es extends se{constructor(t,e,s=null,o=null,a=null){super(),this.scene=t,this.camera=e,this.overrideMaterial=s,this.clearColor=o,this.clearAlpha=a,this.clear=!0,this.clearDepth=!1,this.needsSwap=!1,this.isRenderPass=!0,this._oldClearColor=new A}render(t,e,s){const o=t.autoClear;t.autoClear=!1;let a,i;this.overrideMaterial!==null&&(i=this.scene.overrideMaterial,this.scene.overrideMaterial=this.overrideMaterial),this.clearColor!==null&&(t.getClearColor(this._oldClearColor),t.setClearColor(this.clearColor,t.getClearAlpha())),this.clearAlpha!==null&&(a=t.getClearAlpha(),t.setClearAlpha(this.clearAlpha)),this.clearDepth==!0&&t.clearDepth(),t.setRenderTarget(this.renderToScreen?null:s),this.clear===!0&&t.clear(t.autoClearColor,t.autoClearDepth,t.autoClearStencil),t.render(this.scene,this.camera),this.clearColor!==null&&t.setClearColor(this._oldClearColor),this.clearAlpha!==null&&t.setClearAlpha(a),this.overrideMaterial!==null&&(this.scene.overrideMaterial=i),t.autoClear=o}}const ts={uniforms:{tDiffuse:{value:null},luminosityThreshold:{value:1},smoothWidth:{value:1},defaultColor:{value:new A(0)},defaultOpacity:{value:0}},vertexShader:`

		varying vec2 vUv;

		void main() {

			vUv = uv;

			gl_Position = projectionMatrix * modelViewMatrix * vec4( position, 1.0 );

		}`,fragmentShader:`

		uniform sampler2D tDiffuse;
		uniform vec3 defaultColor;
		uniform float defaultOpacity;
		uniform float luminosityThreshold;
		uniform float smoothWidth;

		varying vec2 vUv;

		void main() {

			vec4 texel = texture2D( tDiffuse, vUv );

			float v = luminance( texel.xyz );

			vec4 outputColor = vec4( defaultColor.rgb, defaultOpacity );

			float alpha = smoothstep( luminosityThreshold, luminosityThreshold + smoothWidth, v );

			gl_FragColor = mix( outputColor, texel, alpha );

		}`};class te extends se{constructor(t,e=1,s,o){super(),this.strength=e,this.radius=s,this.threshold=o,this.resolution=t!==void 0?new R(t.x,t.y):new R(256,256),this.clearColor=new A(0,0,0),this.needsSwap=!1,this.renderTargetsHorizontal=[],this.renderTargetsVertical=[],this.nMips=5;let a=Math.round(this.resolution.x/2),i=Math.round(this.resolution.y/2);this.renderTargetBright=new ae(a,i,{type:ie}),this.renderTargetBright.texture.name="UnrealBloomPass.bright",this.renderTargetBright.texture.generateMipmaps=!1;for(let n=0;n<this.nMips;n++){const r=new ae(a,i,{type:ie});r.texture.name="UnrealBloomPass.h"+n,r.texture.generateMipmaps=!1,this.renderTargetsHorizontal.push(r);const p=new ae(a,i,{type:ie});p.texture.name="UnrealBloomPass.v"+n,p.texture.generateMipmaps=!1,this.renderTargetsVertical.push(p),a=Math.round(a/2),i=Math.round(i/2)}const c=ts;this.highPassUniforms=be.clone(c.uniforms),this.highPassUniforms.luminosityThreshold.value=o,this.highPassUniforms.smoothWidth.value=.01,this.materialHighPassFilter=new D({uniforms:this.highPassUniforms,vertexShader:c.vertexShader,fragmentShader:c.fragmentShader}),this.separableBlurMaterials=[];const l=[6,10,14,18,22];a=Math.round(this.resolution.x/2),i=Math.round(this.resolution.y/2);for(let n=0;n<this.nMips;n++)this.separableBlurMaterials.push(this._getSeparableBlurMaterial(l[n])),this.separableBlurMaterials[n].uniforms.invSize.value=new R(1/a,1/i),a=Math.round(a/2),i=Math.round(i/2);this.compositeMaterial=this._getCompositeMaterial(this.nMips),this.compositeMaterial.uniforms.blurTexture1.value=this.renderTargetsVertical[0].texture,this.compositeMaterial.uniforms.blurTexture2.value=this.renderTargetsVertical[1].texture,this.compositeMaterial.uniforms.blurTexture3.value=this.renderTargetsVertical[2].texture,this.compositeMaterial.uniforms.blurTexture4.value=this.renderTargetsVertical[3].texture,this.compositeMaterial.uniforms.blurTexture5.value=this.renderTargetsVertical[4].texture,this.compositeMaterial.uniforms.bloomStrength.value=e,this.compositeMaterial.uniforms.bloomRadius.value=.1;const h=[1,.8,.6,.4,.2];this.compositeMaterial.uniforms.bloomFactors.value=h,this.bloomTintColors=[new T(1,1,1),new T(1,1,1),new T(1,1,1),new T(1,1,1),new T(1,1,1)],this.compositeMaterial.uniforms.bloomTintColors.value=this.bloomTintColors,this.copyUniforms=be.clone(we.uniforms),this.blendMaterial=new D({uniforms:this.copyUniforms,vertexShader:we.vertexShader,fragmentShader:we.fragmentShader,premultipliedAlpha:!0,blending:$,depthTest:!1,depthWrite:!1,transparent:!0}),this._oldClearColor=new A,this._oldClearAlpha=1,this._basic=new K,this._fsQuad=new De(null)}dispose(){for(let t=0;t<this.renderTargetsHorizontal.length;t++)this.renderTargetsHorizontal[t].dispose();for(let t=0;t<this.renderTargetsVertical.length;t++)this.renderTargetsVertical[t].dispose();this.renderTargetBright.dispose();for(let t=0;t<this.separableBlurMaterials.length;t++)this.separableBlurMaterials[t].dispose();this.compositeMaterial.dispose(),this.blendMaterial.dispose(),this._basic.dispose(),this._fsQuad.dispose()}setSize(t,e){let s=Math.round(t/2),o=Math.round(e/2);this.renderTargetBright.setSize(s,o);for(let a=0;a<this.nMips;a++)this.renderTargetsHorizontal[a].setSize(s,o),this.renderTargetsVertical[a].setSize(s,o),this.separableBlurMaterials[a].uniforms.invSize.value=new R(1/s,1/o),s=Math.round(s/2),o=Math.round(o/2)}render(t,e,s,o,a){t.getClearColor(this._oldClearColor),this._oldClearAlpha=t.getClearAlpha();const i=t.autoClear;t.autoClear=!1,t.setClearColor(this.clearColor,0),a&&t.state.buffers.stencil.setTest(!1),this.renderToScreen&&(this._fsQuad.material=this._basic,this._basic.map=s.texture,t.setRenderTarget(null),t.clear(),this._fsQuad.render(t)),this.highPassUniforms.tDiffuse.value=s.texture,this.highPassUniforms.luminosityThreshold.value=this.threshold,this._fsQuad.material=this.materialHighPassFilter,t.setRenderTarget(this.renderTargetBright),t.clear(),this._fsQuad.render(t);let c=this.renderTargetBright;for(let l=0;l<this.nMips;l++)this._fsQuad.material=this.separableBlurMaterials[l],this.separableBlurMaterials[l].uniforms.colorTexture.value=c.texture,this.separableBlurMaterials[l].uniforms.direction.value=te.BlurDirectionX,t.setRenderTarget(this.renderTargetsHorizontal[l]),t.clear(),this._fsQuad.render(t),this.separableBlurMaterials[l].uniforms.colorTexture.value=this.renderTargetsHorizontal[l].texture,this.separableBlurMaterials[l].uniforms.direction.value=te.BlurDirectionY,t.setRenderTarget(this.renderTargetsVertical[l]),t.clear(),this._fsQuad.render(t),c=this.renderTargetsVertical[l];this._fsQuad.material=this.compositeMaterial,this.compositeMaterial.uniforms.bloomStrength.value=this.strength,this.compositeMaterial.uniforms.bloomRadius.value=this.radius,this.compositeMaterial.uniforms.bloomTintColors.value=this.bloomTintColors,t.setRenderTarget(this.renderTargetsHorizontal[0]),t.clear(),this._fsQuad.render(t),this._fsQuad.material=this.blendMaterial,this.copyUniforms.tDiffuse.value=this.renderTargetsHorizontal[0].texture,a&&t.state.buffers.stencil.setTest(!0),this.renderToScreen?(t.setRenderTarget(null),this._fsQuad.render(t)):(t.setRenderTarget(s),this._fsQuad.render(t)),t.setClearColor(this._oldClearColor,this._oldClearAlpha),t.autoClear=i}_getSeparableBlurMaterial(t){const e=[],s=t/3;for(let o=0;o<t;o++)e.push(.39894*Math.exp(-.5*o*o/(s*s))/s);return new D({defines:{KERNEL_RADIUS:t},uniforms:{colorTexture:{value:null},invSize:{value:new R(.5,.5)},direction:{value:new R(.5,.5)},gaussianCoefficients:{value:e}},vertexShader:`

				varying vec2 vUv;

				void main() {

					vUv = uv;
					gl_Position = projectionMatrix * modelViewMatrix * vec4( position, 1.0 );

				}`,fragmentShader:`

				#include <common>

				varying vec2 vUv;

				uniform sampler2D colorTexture;
				uniform vec2 invSize;
				uniform vec2 direction;
				uniform float gaussianCoefficients[KERNEL_RADIUS];

				void main() {

					float weightSum = gaussianCoefficients[0];
					vec3 diffuseSum = texture2D( colorTexture, vUv ).rgb * weightSum;

					for ( int i = 1; i < KERNEL_RADIUS; i ++ ) {

						float x = float( i );
						float w = gaussianCoefficients[i];
						vec2 uvOffset = direction * invSize * x;
						vec3 sample1 = texture2D( colorTexture, vUv + uvOffset ).rgb;
						vec3 sample2 = texture2D( colorTexture, vUv - uvOffset ).rgb;
						diffuseSum += ( sample1 + sample2 ) * w;

					}

					gl_FragColor = vec4( diffuseSum, 1.0 );

				}`})}_getCompositeMaterial(t){return new D({defines:{NUM_MIPS:t},uniforms:{blurTexture1:{value:null},blurTexture2:{value:null},blurTexture3:{value:null},blurTexture4:{value:null},blurTexture5:{value:null},bloomStrength:{value:1},bloomFactors:{value:null},bloomTintColors:{value:null},bloomRadius:{value:0}},vertexShader:`

				varying vec2 vUv;

				void main() {

					vUv = uv;
					gl_Position = projectionMatrix * modelViewMatrix * vec4( position, 1.0 );

				}`,fragmentShader:`

				varying vec2 vUv;

				uniform sampler2D blurTexture1;
				uniform sampler2D blurTexture2;
				uniform sampler2D blurTexture3;
				uniform sampler2D blurTexture4;
				uniform sampler2D blurTexture5;
				uniform float bloomStrength;
				uniform float bloomRadius;
				uniform float bloomFactors[NUM_MIPS];
				uniform vec3 bloomTintColors[NUM_MIPS];

				float lerpBloomFactor( const in float factor ) {

					float mirrorFactor = 1.2 - factor;
					return mix( factor, mirrorFactor, bloomRadius );

				}

				void main() {

					// 3.0 for backwards compatibility with previous alpha-based intensity
					vec3 bloom = 3.0 * bloomStrength * (
						lerpBloomFactor( bloomFactors[ 0 ] ) * bloomTintColors[ 0 ] * texture2D( blurTexture1, vUv ).rgb +
						lerpBloomFactor( bloomFactors[ 1 ] ) * bloomTintColors[ 1 ] * texture2D( blurTexture2, vUv ).rgb +
						lerpBloomFactor( bloomFactors[ 2 ] ) * bloomTintColors[ 2 ] * texture2D( blurTexture3, vUv ).rgb +
						lerpBloomFactor( bloomFactors[ 3 ] ) * bloomTintColors[ 3 ] * texture2D( blurTexture4, vUv ).rgb +
						lerpBloomFactor( bloomFactors[ 4 ] ) * bloomTintColors[ 4 ] * texture2D( blurTexture5, vUv ).rgb
					);

					float bloomAlpha = max( bloom.r, max( bloom.g, bloom.b ) );
					gl_FragColor = vec4( bloom, bloomAlpha );

				}`})}}te.BlurDirectionX=new R(1,0);te.BlurDirectionY=new R(0,1);const ss=1.5;class X{constructor(){g(this,"renderer");g(this,"scene");g(this,"camera");g(this,"fov",50);g(this,"toneMapping",Ze);g(this,"glow",null);g(this,"clock",{value:0});g(this,"aspect",{value:1});g(this,"composer",null);g(this,"owned",[])}layout(){}init(t,e,s){if(this.clock={value:0},this.aspect={value:e/s},this.owned=[],this.renderer=new At({canvas:t,antialias:!this.glow,powerPreference:"high-performance"}),this.renderer.toneMapping=this.toneMapping,this.scene=new Oe,this.camera=new _t(this.fov,e/s,.1,400),this.build(),this.glow){const o=new ae(e,s,{type:ie,samples:4}),a=new te(new R(e,s),this.glow.strength,this.glow.radius,this.glow.threshold),i=new Jt;this.composer=new Kt(this.renderer,o),this.composer.addPass(new es(this.scene,this.camera)),this.composer.addPass(a),this.composer.addPass(i),this.owned.push(a,i,this.composer)}this.resize(e,s)}draw(t,e){if(!this.renderer)return;const s=Math.min(e,.1);this.clock.value+=s,this.frame(s),this.composer?this.composer.render(s):this.renderer.render(this.scene,this.camera)}resize(t,e){var o,a;if(!this.renderer)return;const s=Math.min(window.devicePixelRatio,ss);this.renderer.setPixelRatio(s),this.renderer.setSize(t,e,!1),(o=this.composer)==null||o.setPixelRatio(s),(a=this.composer)==null||a.setSize(t,e),this.aspect.value=this.camera.aspect=t/e,this.camera.updateProjectionMatrix(),this.layout()}destroy(){var t,e;(t=this.scene)==null||t.traverse(s=>{const{geometry:o,material:a}=s;o==null||o.dispose(),s instanceof J&&s.dispose();for(const i of[a??[]].flat()){const c=i instanceof D?Object.values(i.uniforms).map(l=>l.value):Object.values(i);for(const l of c)l instanceof zt&&l.dispose();i.dispose()}}),this.owned.forEach(s=>s.dispose()),this.owned=[],this.composer=null,(e=this.renderer)==null||e.dispose()}addBackdrop(t,e={}){const s=new z(new ee(2,2),new D({uniforms:{uTime:this.clock,uAspect:this.aspect,...e},vertexShader:"varying vec2 vUv; void main() { vUv = uv; gl_Position = vec4(position.xy, 1.0, 1.0); }",fragmentShader:`
          uniform float uTime;
          uniform float uAspect;
          varying vec2 vUv;
          ${nt}
          ${t}
          void main() {
            vec3 colour = paint(vUv, (vUv * 2.0 - 1.0) * vec2(uAspect, 1.0));
            colour *= 1.0 + (hash(gl_FragCoord.xy) - 0.5) * 0.05; // hides banding in dark gradients
            gl_FragColor = vec4(max(colour, 0.0), 1.0);
            #include <tonemapping_fragment>
            #include <colorspace_fragment>
          }`,depthTest:!1,depthWrite:!1}));return s.frustumCulled=!1,s.renderOrder=-10,this.scene.add(s),s}addStudio(t,e,s=.01){const o=new Oe;o.background=new A(t);for(const{colour:c,power:l,size:h,at:n}of e){const r=new z(new ee(...h),new K({color:new A(c).multiplyScalar(l),side:re}));r.position.set(...n),r.lookAt(0,0,0),o.add(r)}const a=new Pt(this.renderer),i=a.fromScene(o,s,.1,100,{size:512});a.dispose(),o.traverse(c=>{c instanceof z&&(c.geometry.dispose(),c.material.dispose())}),this.scene.environment=i.texture,this.owned.push(i)}}const nt=`
  float hash(vec2 p) {
    p = fract(p * vec2(234.34, 435.345));
    p += dot(p, p + 34.23);
    return fract(p.x * p.y);
  }
  float noise(vec2 p) {
    vec2 i = floor(p), f = fract(p);
    f = f * f * (3.0 - 2.0 * f);
    return mix(mix(hash(i), hash(i + vec2(1, 0)), f.x),
               mix(hash(i + vec2(0, 1)), hash(i + vec2(1, 1)), f.x), f.y);
  }
  float fbm(vec2 p) {
    float a = 0.5, s = 0.0;
    for (int i = 0; i < 5; i++) { s += a * noise(p); p = mat2(1.6, 1.2, -1.2, 1.6) * p; a *= 0.5; }
    return s;
  }`;function H(f,t,e,s=!0){const o=document.createElement("canvas");o.width=f,o.height=t,e(o.getContext("2d"));const a=new Rt(o);return s&&(a.colorSpace=Et),a}const Se=()=>H(64,64,f=>{const t=f.createRadialGradient(32,32,0,32,32,32);t.addColorStop(0,"rgba(255,255,255,1)"),t.addColorStop(.3,"rgba(255,255,255,0.55)"),t.addColorStop(1,"rgba(255,255,255,0)"),f.fillStyle=t,f.fillRect(0,0,64,64)}),M=(f,t)=>f+Math.random()*(t-f),lt=f=>f[Math.floor(Math.random()*f.length)],Te=(f,t,e)=>Q.smoothstep(e,f,t),Ve="アイウエオカキクケコサシスセソタチツテトナニヌネノハヒフヘホマミムメモヤユヨラリルレロワン0123456789NOVAZ:=*+<>",j=8,os=`
  uniform sampler2D uGlyphs;
  uniform sampler2D uWord;     // NOVA 64 on one line
  uniform sampler2D uWordTall; // and on two, for portrait screens

  float glyph(vec2 f, float n) {
    return texture2D(uGlyphs, (vec2(mod(n, ${j}.0), floor(n / ${j}.0)) + f) / ${j}.0).r;
  }
  // size: glyph height. word: how strongly the hidden name shows through.
  vec3 rain(vec2 p, float size, float seed, float word) {
    vec2 g = p / size * vec2(1.3, 1.0);
    vec2 cell = floor(g);
    float column = hash(vec2(cell.x, seed));
    float speed = mix(3.0, 11.0, hash(vec2(cell.x, seed + 3.0)));
    float tail = mix(12.0, 34.0, hash(vec2(cell.x, seed + 7.0)));
    // Rows since the head of the drop passed this cell.
    float k = mod(cell.y + uTime * speed + column * 200.0, tail * 1.5);
    float lit = exp(-3.2 * k / tail) * step(k, tail);
    float head = smoothstep(1.6, 0.4, k);

    vec2 centre = (cell + 0.5) * size / vec2(1.3, 1.0);
    bool tall = uAspect < 1.0;
    vec2 w = centre / (min(3.0, uAspect * 1.75) * vec2(1.0, tall ? 0.7 : 0.25)) + 0.5;
    float inWord = word * step(0.0, w.x) * step(w.x, 1.0) * step(0.0, w.y) * step(w.y, 1.0) * (tall ? texture2D(uWordTall, w).r : texture2D(uWord, w).r);
    float shimmer = 0.75 + 0.25 * sin(uTime * 3.0 + hash(cell) * 40.0);
    lit = max(lit * (1.0 - 0.6 * word), inWord * shimmer);

    // Most glyphs hold still; a few keep flickering through the alphabet.
    float rate = hash(cell + seed) > 0.85 ? 9.0 : 0.35;
    float n = floor(hash(cell + floor(uTime * rate + hash(cell.yx) * 9.0) * 0.37 + seed) * 64.0);
    vec3 trail = mix(vec3(0.0, 0.16, 0.14), vec3(0.06, 0.95, 0.32), lit);
    vec3 colour = mix(trail * lit, vec3(0.75, 1.6, 1.0), max(head * (1.0 - word * 0.7), inWord * 0.35));
    return colour * glyph(fract(g), n);
  }
  vec3 paint(vec2 uv, vec2 p) {
    float cycle = mod(uTime, 26.0);
    float word = smoothstep(9.0, 12.0, cycle) * smoothstep(20.0, 17.0, cycle);
    p *= 1.0 + 0.04 * sin(uTime * 0.13);
    vec3 colour = vec3(0.0, 0.0012, 0.001) + vec3(0.0, 0.004, 0.0035) * (1.0 - uv.y);
    colour += rain(p + 7.3, 0.034, 1.0, 0.0) * 0.16;
    colour += rain(p, uAspect < 1.0 ? 0.034 : 0.05, 2.0, word) * 0.85;
    colour += rain(p * 0.94 + 3.1, 0.125, 3.0, 0.0) * 0.28 * (1.0 - 0.8 * word);
    return colour * (1.0 - 0.32 * dot(uv - 0.5, uv - 0.5) * 2.0);
  }`;class as extends X{constructor(){super(...arguments);g(this,"id","matrix");g(this,"name","Matrix Rain");g(this,"category","classic");g(this,"glow",{strength:.38,radius:.45,threshold:.3});g(this,"toneMapping",Ke)}build(){const e=H(512,512,o=>{o.fillStyle="#fff",o.font='bold 50px "Hiragino Kaku Gothic Pro", "Noto Sans JP", "MS Gothic", monospace',o.textAlign="center",o.textBaseline="middle";for(let a=0;a<j*j;a++)o.save(),o.translate(a%j*64+32,Math.floor(a/j)*64+34),o.scale(-1,1),o.fillText(Ve[a%Ve.length],0,0),o.restore()},!1);e.generateMipmaps=!1,e.minFilter=kt;const s=(o,a)=>H(1024,o,i=>{const c=o/a.length;i.fillStyle="#fff",i.font=`900 ${c*.92}px "Arial Black", Impact, sans-serif`,i.textAlign="center",i.textBaseline="middle",a.forEach((l,h)=>i.fillText(l,512,c*(h+.53),1e3))},!1);this.addBackdrop(os,{uGlyphs:{value:e},uWord:{value:s(256,["NOVA 64"])},uWordTall:{value:s(716,["NOVA","64"])}})}frame(){}}const is=new as,$e=2600,me=120,rs=24,ns=["#ffffff","#ffffff","#cfe0ff","#9fc2ff","#ffe3b8","#ffc08a","#e0c8ff"],ls=`
  uniform float uWarp;
  uniform float uSeed;
  vec3 paint(vec2 uv, vec2 p) {
    float t = uTime * 0.012 + uSeed;
    float a = uTime * 0.008;
    vec2 q = mat2(cos(a), -sin(a), sin(a), cos(a)) * p * (1.15 - 0.25 * uWarp);
    vec2 bend = vec2(fbm(q * 1.3 + t), fbm(q * 1.3 - t + 5.2));
    float cloud = fbm(q * 1.6 + bend * 2.2 + uSeed);
    float dust = fbm(q * 3.4 - bend * 1.5 + 9.0);
    float hue = uTime * 0.02 + uSeed;
    // Neighbouring hues: opposite ones would mix to grey.
    vec3 cool = pow(0.5 + 0.5 * cos(hue + vec3(0.0, 2.1, 4.2)), vec3(1.6));
    vec3 warm = pow(0.5 + 0.5 * cos(hue + 1.25 + vec3(0.0, 2.1, 4.2)), vec3(1.6));
    vec3 colour = vec3(0.002, 0.003, 0.01);
    colour += cool * pow(smoothstep(0.42, 1.0, cloud), 1.6) * 0.42;
    colour += warm * pow(smoothstep(0.5, 0.95, bend.x * 0.6 + cloud * 0.6), 1.7) * 0.6;
    colour *= 0.35 + 1.0 * smoothstep(0.68, 0.32, dust);
    float core = exp(-length(p) * 3.2);
    colour += mix(cool, vec3(1.0), 0.6) * core * (0.01 + 0.3 * uWarp);
    return colour * (1.0 - 0.45 * uWarp);
  }`;class cs extends X{constructor(){super(...arguments);g(this,"id","starfield");g(this,"name","Starfield");g(this,"category","classic");g(this,"fov",70);g(this,"glow",{strength:.7,radius:.6,threshold:.6});g(this,"travel",{value:0});g(this,"streak",{value:0});g(this,"warp",{value:0})}build(){this.travel={value:0},this.streak={value:0},this.warp={value:0},this.addBackdrop(ls,{uWarp:this.warp,uSeed:{value:Math.random()*20}});const e=new Bt;e.setAttribute("position",new Z([-1,0,0,1,0,0,1,1,0,-1,1,0],3)),e.setIndex([0,1,2,0,2,3]),e.instanceCount=$e;const s=[],o=[];for(let i=0;i<$e;i++){const c=Math.random()*Math.PI*2,l=1.2+Math.sqrt(Math.random())*75;s.push(Math.cos(c)*l,Math.sin(c)*l,Math.random()*me,.5+Math.random()**6*2.4);const h=new A(lt(ns)).multiplyScalar(M(.6,1.8));o.push(h.r,h.g,h.b)}e.setAttribute("aPlace",new Me(new Float32Array(s),4)),e.setAttribute("aColour",new Me(new Float32Array(o),3));const a=new z(e,new D({uniforms:{uTime:this.clock,uAspect:this.aspect,uTravel:this.travel,uStreak:this.streak},vertexShader:`
          attribute vec4 aPlace;
          attribute vec3 aColour;
          uniform float uTime, uAspect, uTravel, uStreak;
          varying vec2 vAt;
          varying vec3 vColour;
          void main() {
            float z = mod(aPlace.z - uTravel, ${me}.0);
            vec4 head = projectionMatrix * viewMatrix * vec4(aPlace.xy, -z - 1.0, 1.0);
            vec4 tail = projectionMatrix * viewMatrix * vec4(aPlace.xy, -z - 1.0 - uStreak, 1.0);
            vec2 a = head.xy / head.w * vec2(uAspect, 1.0);
            vec2 b = tail.xy / tail.w * vec2(uAspect, 1.0);
            float size = clamp(0.085 * aPlace.w / (z + 1.0), 0.0014, 0.016);
            vec2 along = a - b;
            along = length(along) > 0.0001 ? normalize(along) : vec2(1.0, 0.0);
            vec2 at = mix(b - along * size, a + along * size, position.y) + vec2(-along.y, along.x) * position.x * size;
            gl_Position = vec4(at / vec2(uAspect, 1.0), 0.0, 1.0);
            vAt = vec2(position.x, length(a - b) > size * 2.0 ? position.y : 2.0 + position.y);
            float twinkle = 0.8 + 0.2 * sin(uTime * 2.0 + aPlace.x * 9.0);
            vColour = aColour * twinkle * smoothstep(${me}.0, ${(me*.55).toFixed(1)}, z) * smoothstep(0.0, 2.0, z);
          }`,fragmentShader:`
          varying vec2 vAt;
          varying vec3 vColour;
          void main() {
            float side = 1.0 - vAt.x * vAt.x;
            float along = vAt.y < 1.5 ? pow(clamp(vAt.y, 0.0, 1.0), 1.7) : max(0.0, 1.0 - pow((vAt.y - 2.5) * 2.0, 2.0));
            gl_FragColor = vec4(vColour * side * along * 2.2, 1.0);
          }`,blending:$,depthTest:!1,depthWrite:!1,side:re}));a.frustumCulled=!1,this.scene.add(a)}frame(e){const s=this.clock.value%rs,o=Te(12,15,s)*(1-Te(20,21.5,s));this.warp.value=o,this.travel.value+=e*(5+o*o*95),this.streak.value=.12+o*o*15,this.camera.rotation.z=Math.sin(this.clock.value*.07)*.35}}const ct=new cs,hs=`
  uniform float uSeed;

  float field(vec2 p) {
    float t = uTime * 0.16 + uSeed;
    // Bend the space first, so the bands flow instead of forming rings.
    p += 0.42 * vec2(sin(p.y * 1.7 + t), cos(p.x * 1.5 - t * 0.8));
    p += 0.24 * vec2(sin(p.y * 3.1 - t * 1.3), cos(p.x * 2.7 + t * 1.1));
    float v = sin(p.x * 1.9 + t) + sin(p.y * 1.6 - t * 0.7) + sin((p.x + p.y) * 1.3 + t * 0.5);
    vec2 c = p - vec2(sin(t * 0.4), cos(t * 0.3)) * 0.7;
    return (v + sin(sqrt(dot(c, c) + 0.2) * 3.4 - t * 1.4)) * 0.25;
  }
  // Four blue-green enamels, each a loop through four colours: lagoon, spring, deep water, reef.
  vec3 mood(float n, float v) {
    vec3 a, b, c, d;
    if (n < 1.0) { a = vec3(0.01, 0.05, 0.2); b = vec3(0.02, 0.36, 0.7); c = vec3(0.1, 0.82, 0.78); d = vec3(0.8, 0.98, 0.92); }
    else if (n < 2.0) { a = vec3(0.01, 0.09, 0.14); b = vec3(0.02, 0.45, 0.44); c = vec3(0.18, 0.84, 0.56); d = vec3(0.7, 0.98, 0.86); }
    else if (n < 3.0) { a = vec3(0.02, 0.03, 0.2); b = vec3(0.05, 0.27, 0.75); c = vec3(0.14, 0.64, 0.95); d = vec3(0.7, 0.95, 1.0); }
    else { a = vec3(0.01, 0.07, 0.17); b = vec3(0.02, 0.5, 0.47); c = vec3(0.2, 0.86, 0.62); d = vec3(0.2, 0.5, 0.95); }
    float t = fract(v) * 4.0, k = smoothstep(0.0, 1.0, fract(t));
    return t < 1.0 ? mix(a, b, k) : t < 2.0 ? mix(b, c, k) : t < 3.0 ? mix(c, d, k) : mix(d, a, k);
  }
  vec3 paint(vec2 uv, vec2 p) {
    float v = field(p);
    vec2 e = vec2(0.012, 0.0);
    vec2 slope = vec2(field(p + e.xy) - v, field(p + e.yx) - v) / e.x;
    float bands = v * 1.7 + uTime * 0.02;

    float m = mod(uTime / 22.0 + uSeed, 4.0);
    float next = smoothstep(0.75, 1.0, fract(m));
    vec3 colour = mix(mood(m, bands), mood(mod(m + 1.0, 4.0), bands), next);
    colour = pow(colour, vec3(2.0));

    vec3 normal = normalize(vec3(-slope * 0.62, 1.0));
    vec3 light = normalize(vec3(-0.5, 0.75, 0.75));
    colour *= 0.35 + 1.0 * max(dot(normal, light), 0.0);
    float sheen = pow(max(reflect(-light, normal).z, 0.0), 26.0);
    float rim = pow(1.0 - normal.z, 1.6);
    colour += sheen * 0.42 + rim * colour * 1.3;
    return colour * (1.0 - 0.55 * dot(uv - 0.5, uv - 0.5));
  }`;class fs extends X{constructor(){super(...arguments);g(this,"id","plasma");g(this,"name","Plasma");g(this,"category","classic");g(this,"toneMapping",Ke)}build(){this.addBackdrop(hs,{uSeed:{value:Math.random()*40}})}frame(){}}const us=new fs,N=["#ff3d81","#ff8a1f","#ffd21f","#36e27a","#1fd6ff","#5b7cff","#b45cff"],q=4,ge=260,ds=`
  uniform vec2 uLogo;
  uniform vec3 uColour;
  uniform vec4 uRings[${q}]; // x, y, age, strength
  uniform vec3 uRingColours[${q}];
  vec3 paint(vec2 uv, vec2 p) {
    float d = length((p - uLogo) * vec2(0.72, 1.0));
    vec3 light = uColour * (0.62 * exp(-d * 2.2) + 0.08 * exp(-d * 0.8));
    for (int i = 0; i < ${q}; i++) {
      float r = length(p - uRings[i].xy), age = uRings[i].z;
      float band = r - age * 1.5;
      light += uRingColours[i] * uRings[i].w * exp(-age * 1.5) * (exp(-band * band * 90.0) * 0.9 + exp(-r * 3.0) * 0.5);
    }
    vec2 cell = fract(p * 17.0) - 0.5;
    float level = clamp(dot(light, vec3(0.5)), 0.0, 1.0);
    float dots = smoothstep(0.05, -0.05, length(cell) - 0.1 - 0.3 * sqrt(level));
    return vec3(0.0025, 0.0028, 0.005) + light * (0.16 + 1.15 * dots) + vec3(0.006, 0.007, 0.012) * dots;
  }`;class ps extends X{constructor(){super(...arguments);g(this,"id","bouncing-logo");g(this,"name","Bouncing Logo");g(this,"category","retro");g(this,"fov",30);g(this,"glow",{strength:.4,radius:.6,threshold:1});g(this,"badge");g(this,"neon");g(this,"key");g(this,"sparks");g(this,"sparkState",[]);g(this,"nextSpark",0);g(this,"half",{x:.4,y:.25});g(this,"position",new R);g(this,"velocity",new R);g(this,"tilt",new R);g(this,"hue",0);g(this,"colour",new A);g(this,"rings",[]);g(this,"ringColours",[]);g(this,"nextRing",0)}build(){this.hue=Math.floor(Math.random()*N.length),this.colour=new A(N[this.hue]),this.rings=Array.from({length:q},()=>new It(0,0,99,0)),this.ringColours=Array.from({length:q},()=>new A),this.position.set(M(-.4,.4),M(-.4,.4)),this.velocity.set(Math.random()>.5?.42:-.42,Math.random()>.5?.31:-.31),this.tilt.set(0,0),this.addBackdrop(ds,{uLogo:{value:this.position},uColour:{value:this.colour},uRings:{value:this.rings},uRingColours:{value:this.ringColours}}),this.addStudio("#1c1f2c",[{colour:"#cfd6ee",power:1.25,size:[14,5],at:[0,5,9]},{colour:"#ffffff",power:8,size:[8,2],at:[0,7,4]},{colour:"#dfe6ff",power:5,size:[1.2,8],at:[-6,1,6]},{colour:"#ffffff",power:4,size:[.7,8],at:[5,1,7]},{colour:"#6f7cff",power:3,size:[4,4],at:[-8,-3,2]},{colour:"#ff7ab8",power:3,size:[4,4],at:[8,-3,2]}]),this.badge=new L;const e=new ne({color:"#eef0f6",metalness:1,roughness:.14,clearcoat:1});this.neon=new K({toneMapped:!1});const s=(l,h,n)=>{const r=new L;let p=0;for(const u of l){const d=Ut[u],m=new tt(d.shape(),{depth:.3,bevelEnabled:!0,bevelThickness:.07,bevelSize:.05,bevelOffset:-.03,bevelSegments:5,curveSegments:14}),b=new z(m,e);b.position.x=p,r.add(b),p+=d.width+.1}return r.scale.setScalar(h),r.position.set(-(p-.1)*h/2,n,0),this.badge.add(r),(p-.1)*h},o=s("NOVA",.2,.015),a=s("64",.2,-.235),i=(o-a)/2-.05;for(const l of[-1,1])for(let h=0;h<3;h++){const n=new z(new Je(.013,i-.026,6,12),this.neon);n.rotation.z=Math.PI/2,n.position.set(l*(o/2-i/2),-.07-h*.065,.03),this.badge.add(n)}this.half={x:o/2,y:.23},this.scene.add(this.badge),this.key=new Ee("#ffffff",2.5,4),this.scene.add(this.key),this.nextSpark=this.nextRing=0,this.sparkState=Array.from({length:ge},()=>({vx:0,vy:0,life:0,colour:new A}));const c=new he;c.setAttribute("position",new xe(new Float32Array(ge*3),3)),c.setAttribute("color",new xe(new Float32Array(ge*3),3)),this.sparks=new Ue(c,new et({map:Se(),size:.035,vertexColors:!0,transparent:!0,blending:$,depthWrite:!1,toneMapped:!1})),this.sparks.frustumCulled=!1,this.scene.add(this.sparks)}layout(){this.camera.position.z=1/Math.tan(Q.degToRad(this.fov/2)),this.badge.scale.setScalar(Math.min(1,this.aspect.value*.85))}hit(e,s,o){this.hue=(this.hue+1+Math.floor(Math.random()*(N.length-1)))%N.length;const a=new A(N[this.hue]);this.rings[this.nextRing].set(e,s,0,o?2:.8),this.ringColours[this.nextRing].copy(a),this.nextRing=(this.nextRing+1)%q;const i=this.sparks.geometry.attributes.position;for(let c=0;c<(o?180:36);c++){const l=this.sparkState[this.nextSpark],h=Math.atan2(-s,-e*.6)+M(-1.3,1.3),n=M(.15,o?1.9:1);l.vx=Math.cos(h)*n,l.vy=Math.sin(h)*n,l.life=1,l.colour.set(o?N[c%N.length]:N[this.hue]),i.setXYZ(this.nextSpark,e,s,.1),this.nextSpark=(this.nextSpark+1)%ge}}frame(e){const{position:s,velocity:o,tilt:a}=this,i=this.badge.scale.x,c={x:this.aspect.value-this.half.x*i-.02,y:1-this.half.y*i-.02};s.addScaledVector(o,e);const l=Math.abs(s.x)>c.x,h=Math.abs(s.y)>c.y;if(l&&(o.x=-Math.sign(s.x)*Math.abs(o.x),a.y-=Math.sign(s.x)*.5),h&&(o.y=-Math.sign(s.y)*Math.abs(o.y),a.x+=Math.sign(s.y)*.5),s.x=Q.clamp(s.x,-c.x,c.x),s.y=Q.clamp(s.y,-c.y,c.y),l||h){const u=c.x-Math.abs(s.x)<.025&&c.y-Math.abs(s.y)<.025,d=m=>Math.sign(s[m])*this.half[m]*i;this.hit(s.x+(l||u?d("x"):0),s.y+(h||u?d("y"):0),u)}this.colour.lerp(new A(N[this.hue]),1-Math.exp(-e*5)),this.neon.color.copy(this.colour).multiplyScalar(2.6),this.key.color.copy(this.colour),this.key.position.set(s.x,s.y-.5,.7);const n=this.clock.value;a.multiplyScalar(Math.exp(-e*2.2)),this.badge.position.set(s.x,s.y,0),this.badge.rotation.set(-o.y*.4+a.x*Math.cos(n*9),o.x*.7+Math.sin(n*.7)*.18+a.y*Math.cos(n*9),0);for(const u of this.rings)u.z+=e;const r=this.sparks.geometry.attributes.position,p=this.sparks.geometry.attributes.color;this.sparkState.forEach((u,d)=>{u.life=Math.max(0,u.life-e*.75),u.vy-=e*.9,r.setXYZ(d,r.getX(d)+u.vx*e,r.getY(d)+u.vy*e,.1);const m=u.life**2*2.5;p.setXYZ(d,u.colour.r*m,u.colour.g*m,u.colour.b*m)}),r.needsUpdate=p.needsUpdate=!0}}const ms=new ps,oe=new T;function B(f,t,e,s,o,a){const i=2*Math.PI*o/4,c=Math.max(a-2*o,0),l=Math.PI/4;oe.copy(t),oe[s]=0,oe.normalize();const h=.5*i/(i+c),n=1-oe.angleTo(f)/l;return Math.sign(oe[e])===1?n*h:c/(i+c)+h+h*(1-n)}class Y extends le{constructor(t=1,e=1,s=1,o=2,a=.1){const i=o*2+1;if(a=Math.min(t/2,e/2,s/2,a),super(1,1,1,i,i,i),this.type="RoundedBoxGeometry",this.parameters={width:t,height:e,depth:s,segments:o,radius:a},i===1)return;const c=this.toNonIndexed();this.index=null,this.attributes.position=c.attributes.position,this.attributes.normal=c.attributes.normal,this.attributes.uv=c.attributes.uv;const l=new T,h=new T,n=new T(t,e,s).divideScalar(2).subScalar(a),r=this.attributes.position.array,p=this.attributes.normal.array,u=this.attributes.uv.array,d=r.length/6,m=new T,b=.5/i;for(let v=0,w=0;v<r.length;v+=3,w+=2)switch(l.fromArray(r,v),h.copy(l),h.x-=Math.sign(h.x)*b,h.y-=Math.sign(h.y)*b,h.z-=Math.sign(h.z)*b,h.normalize(),r[v+0]=n.x*Math.sign(l.x)+h.x*a,r[v+1]=n.y*Math.sign(l.y)+h.y*a,r[v+2]=n.z*Math.sign(l.z)+h.z*a,p[v+0]=h.x,p[v+1]=h.y,p[v+2]=h.z,Math.floor(v/d)){case 0:m.set(1,0,0),u[w+0]=B(m,h,"z","y",a,s),u[w+1]=1-B(m,h,"y","z",a,e);break;case 1:m.set(-1,0,0),u[w+0]=1-B(m,h,"z","y",a,s),u[w+1]=1-B(m,h,"y","z",a,e);break;case 2:m.set(0,1,0),u[w+0]=1-B(m,h,"x","z",a,t),u[w+1]=B(m,h,"z","x",a,s);break;case 3:m.set(0,-1,0),u[w+0]=1-B(m,h,"x","z",a,t),u[w+1]=1-B(m,h,"z","x",a,s);break;case 4:m.set(0,0,1),u[w+0]=1-B(m,h,"x","y",a,t),u[w+1]=1-B(m,h,"y","x",a,e);break;case 5:m.set(0,0,-1),u[w+0]=B(m,h,"x","y",a,t),u[w+1]=1-B(m,h,"y","x",a,e);break}}static fromJSON(t){return new Y(t.width,t.height,t.depth,t.segments,t.radius)}}function Ce(f,t=!1){const e=f[0].index!==null,s=new Set(Object.keys(f[0].attributes)),o=new Set(Object.keys(f[0].morphAttributes)),a={},i={},c=f[0].morphTargetsRelative,l=new he;let h=0;for(let n=0;n<f.length;++n){const r=f[n];let p=0;if(e!==(r.index!==null))return console.error("THREE.BufferGeometryUtils: .mergeGeometries() failed with geometry at index "+n+". All geometries must have compatible attributes; make sure index attribute exists among all geometries, or in none of them."),null;for(const u in r.attributes){if(!s.has(u))return console.error("THREE.BufferGeometryUtils: .mergeGeometries() failed with geometry at index "+n+'. All geometries must have compatible attributes; make sure "'+u+'" attribute exists among all geometries, or in none of them.'),null;a[u]===void 0&&(a[u]=[]),a[u].push(r.attributes[u]),p++}if(p!==s.size)return console.error("THREE.BufferGeometryUtils: .mergeGeometries() failed with geometry at index "+n+". Make sure all geometries have the same number of attributes."),null;if(c!==r.morphTargetsRelative)return console.error("THREE.BufferGeometryUtils: .mergeGeometries() failed with geometry at index "+n+". .morphTargetsRelative must be consistent throughout all geometries."),null;for(const u in r.morphAttributes){if(!o.has(u))return console.error("THREE.BufferGeometryUtils: .mergeGeometries() failed with geometry at index "+n+".  .morphAttributes must be consistent throughout all geometries."),null;i[u]===void 0&&(i[u]=[]),i[u].push(r.morphAttributes[u])}if(t){let u;if(e)u=r.index.count;else if(r.attributes.position!==void 0)u=r.attributes.position.count;else return console.error("THREE.BufferGeometryUtils: .mergeGeometries() failed with geometry at index "+n+". The geometry must have either an index or a position attribute"),null;l.addGroup(h,u,n),h+=u}}if(e){let n=0;const r=[];for(let p=0;p<f.length;++p){const u=f[p].index;for(let d=0;d<u.count;++d)r.push(u.getX(d)+n);n+=f[p].attributes.position.count}l.setIndex(r)}for(const n in a){const r=Qe(a[n]);if(!r)return console.error("THREE.BufferGeometryUtils: .mergeGeometries() failed while trying to merge the "+n+" attribute."),null;l.setAttribute(n,r)}for(const n in i){const r=i[n][0].length;if(r===0)break;l.morphAttributes=l.morphAttributes||{},l.morphAttributes[n]=[];for(let p=0;p<r;++p){const u=[];for(let m=0;m<i[n].length;++m)u.push(i[n][m][p]);const d=Qe(u);if(!d)return console.error("THREE.BufferGeometryUtils: .mergeGeometries() failed while trying to merge the "+n+" morphAttribute."),null;l.morphAttributes[n].push(d)}}return l}function Qe(f){let t,e,s,o=-1,a=0;for(let h=0;h<f.length;++h){const n=f[h];if(t===void 0&&(t=n.array.constructor),t!==n.array.constructor)return console.error("THREE.BufferGeometryUtils: .mergeAttributes() failed. BufferAttribute.array must be of consistent array types across matching attributes."),null;if(e===void 0&&(e=n.itemSize),e!==n.itemSize)return console.error("THREE.BufferGeometryUtils: .mergeAttributes() failed. BufferAttribute.itemSize must be consistent across matching attributes."),null;if(s===void 0&&(s=n.normalized),s!==n.normalized)return console.error("THREE.BufferGeometryUtils: .mergeAttributes() failed. BufferAttribute.normalized must be consistent across matching attributes."),null;if(o===-1&&(o=n.gpuType),o!==n.gpuType)return console.error("THREE.BufferGeometryUtils: .mergeAttributes() failed. BufferAttribute.gpuType must be consistent across matching attributes."),null;a+=n.count*e}const i=new t(a),c=new xe(i,e,s);let l=0;for(let h=0;h<f.length;++h){const n=f[h];if(n.isInterleavedBufferAttribute){const r=l/e;for(let p=0,u=n.count;p<u;p++)for(let d=0;d<e;d++){const m=n.getComponent(p,d);c.setComponent(p+r,d,m)}}else i.set(n.array,l);l+=n.count*e}return o!==void 0&&(c.gpuType=o),c}function gs(f,t=1e-4){t=Math.max(t,Number.EPSILON);const e={},s=f.getIndex(),o=f.getAttribute("position"),a=s?s.count:o.count;let i=0;const c=Object.keys(f.attributes),l={},h={},n=[],r=["getX","getY","getZ","getW"],p=["setX","setY","setZ","setW"];for(let w=0,x=c.length;w<x;w++){const S=c[w],y=f.attributes[S];l[S]=new y.constructor(new y.array.constructor(y.count*y.itemSize),y.itemSize,y.normalized);const _=f.morphAttributes[S];_&&(h[S]||(h[S]=[]),_.forEach((P,I)=>{const G=new P.array.constructor(P.count*P.itemSize);h[S][I]=new P.constructor(G,P.itemSize,P.normalized)}))}const u=t*.5,d=Math.log10(1/t),m=Math.pow(10,d),b=u*m;for(let w=0;w<a;w++){const x=s?s.getX(w):w;let S="";for(let y=0,_=c.length;y<_;y++){const P=c[y],I=f.getAttribute(P),G=I.itemSize;for(let W=0;W<G;W++)S+=`${~~(I[r[W]](x)*m+b)},`}if(S in e)n.push(e[S]);else{for(let y=0,_=c.length;y<_;y++){const P=c[y],I=f.getAttribute(P),G=f.morphAttributes[P],W=I.itemSize,fe=l[P],ht=h[P];for(let ue=0;ue<W;ue++){const Ge=r[ue],Ne=p[ue];if(fe[Ne](i,I[Ge](x)),G)for(let de=0,ft=G.length;de<ft;de++)ht[de][Ne](i,G[de][Ge](x))}}e[S]=i,n.push(i),i++}}const v=f.clone();for(const w in f.attributes){const x=l[w];if(v.setAttribute(w,new x.constructor(x.array.slice(0,i*x.itemSize),x.itemSize,x.normalized)),w in h)for(let S=0;S<h[w].length;S++){const y=h[w][S];v.morphAttributes[w][S]=new y.constructor(y.array.slice(0,i*y.itemSize),y.itemSize,y.normalized)}}return v.setIndex(n),v}const Ae=11,vs=9,ws=`
  vec3 paint(vec2 uv, vec2 p) {
    vec3 colour = mix(vec3(0.02, 0.012, 0.07), vec3(0.001, 0.002, 0.014), smoothstep(0.0, 0.85, uv.y));
    vec2 g = p * 16.0;
    float star = hash(floor(g));
    vec2 off = fract(g) - 0.2 - 0.6 * vec2(hash(floor(g) + 3.0), hash(floor(g) + 8.0));
    float twinkle = 0.65 + 0.35 * sin(uTime * (1.0 + star * 2.0) + star * 50.0);
    colour += step(0.72, star) * smoothstep(0.085 * star, 0.0, length(off)) * twinkle * vec3(0.75, 0.85, 1.0) * 0.8;
    vec2 m = p - vec2(uAspect * 0.62, 0.6);
    float d = length(m);
    float disc = smoothstep(0.2, 0.193, d);
    float craters = 0.72 + 0.4 * noise(m * 13.0 + 4.0) * noise(m * 29.0);
    colour = mix(colour, vec3(1.0, 0.93, 0.78) * craters * 0.95, disc);
    colour += vec3(0.45, 0.42, 0.7) * exp(-d * 2.7) * 0.2;
    // Two banks of cloud sliding past, rim-lit by the moon.
    for (float i = 0.0; i < 2.0; i++) {
      vec2 q = p * vec2(0.75, 1.5) * (1.35 - i * 0.45) + vec2(uTime * (0.022 + i * 0.03) + i * 7.0, i * 3.0);
      float n = fbm(q + fbm(q * 1.7) * 0.6);
      float top = -0.42 - i * 0.36 + n * 0.75;
      float body = smoothstep(top + 0.1, top - 0.35, p.y);
      float rim = smoothstep(top + 0.12, top - 0.06, p.y) * smoothstep(top - 0.3, top, p.y);
      vec3 shade = mix(vec3(0.055, 0.04, 0.13), vec3(0.016, 0.012, 0.05), i) + n * vec3(0.05, 0.035, 0.1);
      colour = mix(colour, shade, body * 0.92);
      colour += vec3(0.42, 0.38, 0.7) * rim * 0.22 * exp(-d * 0.7);
    }
    return colour;
  }`;function Xe(f,t,e){const s=Array.from({length:f},(o,a)=>{const i=a/(f-1),c=t*(1-.45*i**1.5),l=new ce(1,10,8);return l.scale(.34,.055,c/2),l.translate(0,0,c/2),l.rotateY(-.15+i*e),l.translate(i*.8-.4,-i*.09,0),l});return Ce(s)}function bs(f){const t=new ot;return t.moveTo(-1*f,-1.15*f),t.lineTo(1*f,-1.15*f).quadraticCurveTo(1.12*f,-1.15*f,1.1*f,-1*f),t.lineTo(1.04*f,.35*f).bezierCurveTo(1.5*f,.6*f,1.3*f,1.25*f,.7*f,1.22*f),t.lineTo(-.7*f,1.22*f).bezierCurveTo(-1.3*f,1.25*f,-1.5*f,.6*f,-1.04*f,.35*f),t.lineTo(-1.1*f,-1*f).quadraticCurveTo(-1.12*f,-1.15*f,-1*f,-1.15*f),t}class Ms extends X{constructor(){super(...arguments);g(this,"id","flying-toasters");g(this,"name","Flying Toasters 3D");g(this,"category","gl");g(this,"fov",38);g(this,"glow",{strength:.28,radius:.6,threshold:.9});g(this,"flyers",[])}build(){this.flyers=[],this.camera.position.z=50,this.scene.fog=new Ft("#0a0820",60,115),this.addBackdrop(ws),this.addStudio("#2b2c55",[{colour:"#b9c0ff",power:1.7,size:[16,5],at:[-2,3,9]},{colour:"#fff3dc",power:4,size:[5,4],at:[5,6,5]},{colour:"#ffffff",power:3,size:[12,.8],at:[0,3,8]},{colour:"#6a5cff",power:4,size:[6,8],at:[-8,1,2]},{colour:"#ff5fa8",power:2.6,size:[12,3],at:[0,-7,3]},{colour:"#4fc3ff",power:3,size:[3,8],at:[8,0,-4]}]);const e=new ke("#fff0d8",1.3);e.position.set(20,24,26),this.scene.add(e,new Fe("#8f9dff","#3a1f55",.5));const s=this.buildKit();for(let o=0;o<Ae+vs;o++){const a=o<Ae?this.buildToaster(s):this.buildSlice(s,o%3===0);a.group.scale.setScalar(o<Ae?1.15:.95),this.scene.add(a.group),this.flyers.push(a)}}buildKit(){const e=H(256,256,o=>{const a=o.createRadialGradient(128,128,20,128,128,170);a.addColorStop(0,"#d99a4e"),a.addColorStop(.6,"#e9b970"),a.addColorStop(1,"#a8642a"),o.fillStyle=a,o.fillRect(0,0,256,256);for(let i=0;i<900;i++)o.fillStyle=Math.random()>.5?"rgba(120,66,22,0.25)":"rgba(255,226,170,0.25)",o.beginPath(),o.arc(Math.random()*256,Math.random()*256,M(.6,3),0,7),o.fill()});e.repeat.set(.4,.4),e.offset.set(.5,.5),e.wrapS=e.wrapT=st;const s=new tt(bs(1.15),{depth:.34,bevelEnabled:!0,bevelSize:.06,bevelThickness:.08,bevelSegments:3,curveSegments:10});return s.translate(0,0,-.17),{shell:new Y(5,3.5,2.7,6,.75),foot:new Y(5.15,.55,2.85,4,.25),slot:new Y(3.4,.16,.5,3,.07),lever:new Y(.4,.3,.8,3,.12),dial:new ye(.34,.38,.24,28).rotateX(Math.PI/2),ring:new Dt(.44,.045,10,36),inner:Xe(9,2.6,.5),outer:Xe(9,3.6,.95),bread:s,butter:new Y(.75,.75,.22,3,.1),chrome:new k({color:"#f1f2f8",metalness:1,roughness:.07,envMapIntensity:1.25}),dark:new k({color:"#14141c",roughness:.35,metalness:.3}),hot:new K({color:new A("#ff6a1f").multiplyScalar(3),toneMapped:!1}),plume:new k({color:"#d9dcf0",roughness:.8,envMapIntensity:.35}),crust:new k({color:"#7a4217",roughness:.85}),crumb:new k({map:e,roughness:.9}),gold:new ne({color:"#ffd85a",roughness:.25,clearcoat:1})}}buildToaster(e){const s=new L,o=(c,l,h,n,r,p=s)=>{const u=new z(c,l);return u.position.set(h,n,r),p.add(u),u};o(e.shell,e.chrome,0,0,0),o(e.foot,e.dark,0,-1.6,0);const a=[-.6,.6].map(c=>(o(e.slot,e.hot,0,1.7,c),o(e.bread,[e.crumb,e.crust],0,.9,c)));o(e.lever,e.dark,-2.65,.5,0),o(e.dial,e.dark,1.55,-.65,1.42),o(e.ring,e.hot,1.55,-.65,1.36);const i=[1,-1].map(c=>{const l=new L;l.position.set(.3,.75,c*1.3),l.scale.z=c;const h=new L;return h.position.z=2,o(e.inner,e.plume,0,0,0,l),o(e.outer,e.plume,0,.03,0,h),l.add(h),s.add(l),{shoulder:l,elbow:h,side:c}});return{group:s,wings:i,slices:a,speed:M(5.5,8.5),phase:Math.random()*6.28,spin:new T}}buildSlice(e,s){const o=new L;if(o.add(new z(e.bread,[e.crumb,e.crust])),s){const a=new z(e.butter,e.gold);a.position.set(.1,.1,.3),a.rotation.z=.4,o.add(a)}return o.rotation.set(Math.random()*6,Math.random()*6,0),{group:o,wings:[],slices:[],speed:M(4,6),phase:Math.random()*6.28,spin:new T(M(-.5,.5),M(-.7,.7),M(-.3,.3))}}layout(){const e=this.span();this.flyers.forEach((s,o)=>{const a=o*.618%1,i=o*7%this.flyers.length/this.flyers.length;s.group.userData={lane:a,along:i*e.length,depth:-26+o*11%this.flyers.length*1.75}})}span(){const e=50*Math.tan(Q.degToRad(this.fov/2))*1.45,s=e*this.aspect.value;return{tall:e,wide:s,length:2*(e+s)}}frame(e){const s=this.clock.value,{tall:o,wide:a,length:i}=this.span();for(const{group:c,wings:l,slices:h,speed:n,phase:r,spin:p}of this.flyers){const u=c.userData;u.along=(u.along+n*e)%i;const d=(u.lane-.5)*(o+a)*1.25,m=u.along-i/2;if(c.position.set(-m*.82+d*.5,-m*.5+d*.72,u.depth),!l.length){c.rotation.x+=p.x*e,c.rotation.y+=p.y*e,c.rotation.z+=p.z*e;continue}const b=s*(4.4+r%1)+r;c.position.y+=Math.sin(b-.6)*.35,c.rotation.set(.34,.42+Math.sin(s*.4+r)*.16,.2+Math.sin(s*.6+r)*.06);for(const{shoulder:w,elbow:x,side:S}of l)w.rotation.x=-S*(.35+Math.sin(b)*.62),x.rotation.x=-(.12+Math.sin(b-.9)*.5);const v=Math.max(0,Math.sin(s*.55+r*3))**8;h.forEach((w,x)=>w.position.y=.35+v*(1.15+x*.2))}}}const xs=new Ms,E=17,O=4,_e=4.2,Ye=1.9,je=5,ys=["#35e0ff","#ff4fa3","#8dff5a","#ffc53d","#a98bff"],U=[[1,0],[0,1],[-1,0],[0,-1]];function ze(f,t,e,s,o){const i=512/f,c=512/t,l=Array.from({length:f*(t+1)},(u,d)=>{const m=Math.floor(d/(t+1));return{x:(d%(t+1)-(o&&m%2?.5:0))*c,y:m*i,shade:Math.random()}});o&&l.forEach((u,d)=>d%(t+1)===t&&(u.shade=l[d-t].shade));const h=(u,d,m)=>{for(let b=0;b<d;b++)u.fillStyle=`rgba(${Math.random()>.5?"255,255,255":"0,0,0"},${Math.random()*m})`,u.fillRect(Math.random()*512,Math.random()*512,M(1,5),M(1,4))},n=(u,d,m,b)=>v=>{v.fillStyle=u,v.fillRect(0,0,512,512);for(const{x:w,y:x,shade:S}of l)v.fillStyle=d(S),v.shadowColor=d(S),v.shadowBlur=b,v.beginPath(),v.roundRect(w+5,x+5,c-10,i-10,7),v.fill();v.shadowBlur=0,h(v,5e3,m)},r=H(512,512,n(s,e,.12,0)),p=H(512,512,n("#000",u=>`rgb(${[1,1,1].map(()=>Math.round(150+u*90))})`,.2,5),!1);for(const u of[r,p])u.wrapS=u.wrapT=st,u.anisotropy=8;return{map:r,bumpMap:p}}class Ss extends X{constructor(){super(...arguments);g(this,"id","maze-3d");g(this,"name","3D Maze");g(this,"category","gl");g(this,"fov",72);g(this,"glow",{strength:.5,radius:.7,threshold:.85});g(this,"open",[]);g(this,"visits",[]);g(this,"torches",[]);g(this,"crystals",[]);g(this,"lights",[]);g(this,"lantern");g(this,"cell",[1,1]);g(this,"from",0);g(this,"to",0);g(this,"progress",.5);g(this,"centre",e=>(e+.5)*O);g(this,"isOpen",(e,s)=>{var o;return((o=this.open[s])==null?void 0:o[e])??!1})}build(){this.torches=[],this.crystals=[],this.carve(),this.scene.fog=new at("#0b0a1a",.062),this.scene.background=new A("#0b0a1a"),this.scene.add(new Fe("#6f86ff","#3a2050",1.5)),this.lantern=new Ee("#ffdcb8",5.5,15,1.6),this.scene.add(this.lantern),this.lights=Array.from({length:je},()=>new Ee("#ff9a52",0,14,1.6)),this.scene.add(...this.lights);const e=E*O/2,s=ze(6,3,d=>`hsl(${8+d*16}, ${16+d*14}%, ${27+d*14}%)`,"#17141b",!0),o=ze(3,3,d=>`hsl(${225+d*25}, 12%, ${22+d*12}%)`,"#0c0c12",!1),a=ze(2,2,d=>`hsl(${240+d*20}, 10%, ${14+d*6}%)`,"#07070a",!1);for(const d of[o.map,o.bumpMap,a.map,a.bumpMap])d.repeat.set(E,E);const i=new L,c=new L;c.scale.y=-1,this.scene.add(i,c);const l=[];for(let d=0;d<E;d++)for(let m=0;m<E;m++)this.open[d][m]||l.push([m,d]);const h=new J(new le(O,_e,O),new k({...s,bumpScale:3,roughness:.82}),l.length);l.forEach(([d,m],b)=>h.setMatrixAt(b,new Be().setPosition(this.centre(d),_e/2,this.centre(m)))),h.computeBoundingSphere(),i.add(h);const n=new ee(E*O,E*O),r=new z(n,new k({...a,bumpScale:2,roughness:.95}));r.rotation.x=Math.PI/2,r.position.set(e,_e,e),this.scene.add(r);const p=H(512,512,d=>{d.fillStyle="#dcdcdc",d.fillRect(0,0,512,512);for(let m=0;m<34;m++){const[b,v,w]=[Math.random()*512,Math.random()*512,M(20,60)],x=d.createRadialGradient(b,v,w*.35,b,v,w);x.addColorStop(0,"rgba(105,105,105,0.9)"),x.addColorStop(1,"rgba(105,105,105,0)"),d.fillStyle=x,d.fillRect(b-w,v-w,w*2,w*2)}},!1),u=new z(n,new k({...o,alphaMap:p,bumpScale:2,roughness:.4,metalness:.1,transparent:!0}));u.rotation.x=-Math.PI/2,u.position.set(e,0,e),this.scene.add(u),this.furnish(i,c),this.cell=[1,1],this.to=this.choose(this.cell,0),this.from=this.to,this.progress=.5}carve(){this.open=Array.from({length:E},()=>Array(E).fill(!1)),this.visits=Array.from({length:E},()=>Array(E).fill(0)),this.open[1][1]=!0;const e=[[1,1]];for(;e.length;){const[s,o]=e[e.length-1],a=U.filter(([l,h])=>{var n;return((n=this.open[o+h*2])==null?void 0:n[s+l*2])===!1&&s+l*2>0&&o+h*2>0});if(!a.length){e.pop();continue}const[i,c]=a[Math.floor(Math.random()*a.length)];this.open[o+c][s+i]=this.open[o+c*2][s+i*2]=!0,e.push([s+i*2,o+c*2])}for(let s=0;s<22;s++){const o=1+Math.floor(Math.random()*(E-2)),a=1+Math.floor(Math.random()*(E-2));(o+a)%2&&(this.open[a][o]=!0)}}furnish(e,s){const o=new Le({map:Se(),color:new A("#ff7a22").multiplyScalar(2.2),blending:$,depthWrite:!1,fog:!1}),a=new Le({map:Se(),color:new A("#ffe2a0").multiplyScalar(3),blending:$,depthWrite:!1,fog:!1}),i=new k({color:"#2b2422",roughness:.5,metalness:.7}),c=new ye(.17,.09,.32,12),l=new ye(.04,.05,.6,8),h=[new Gt(.42),new it(.4),new Nt(.5),new Ot(.26,.09,90,12)],n=ys.map(r=>new k({color:r,emissive:r,emissiveIntensity:1.1,roughness:.15,metalness:.2,flatShading:!0}));for(let r=1;r<E-1;r++)for(let p=1;p<E-1;p++){if(!this.open[r][p])continue;const u=U.filter(([d,m])=>!this.isOpen(p+d,r+m));if((p*3+r*5)%7<3&&u.length){const[d,m]=u[(p+r)%u.length],b=new T(this.centre(p)+d*1.62,2.5,this.centre(r)+m*1.62),v=[e,s].flatMap(w=>{const x=new z(c,i);x.position.copy(b);const S=new z(l,i);S.position.set(b.x+d*.17,b.y-.18,b.z+m*.17),S.rotation.set(-m*1,0,d*1);const y=[o,a].map(_=>new Lt(_));return y.forEach(_=>_.position.set(b.x,b.y+.35,b.z)),w.add(x,S,...y),y});this.torches.push({at:b.clone().setY(2.9),flames:v,phase:Math.random()*9})}else if((p*5+r*3)%8===0){const d=this.crystals.length,m=new T(this.centre(p),1.55,this.centre(r)),b=[e,s].map(v=>{const w=new z(h[d%h.length],n[d%n.length]);return v.add(w),w});this.crystals.push({meshes:b,at:m,size:1,phase:Math.random()*6})}}}choose([e,s],o){const i=[0,1,2,3].filter(l=>this.isOpen(e+U[l][0],s+U[l][1])).filter(l=>l!==(o+2)%4);if(!i.length)return(o+2)%4;const c=l=>this.visits[s+U[l][1]][e+U[l][0]]+Math.random()*.5;return i.map(l=>[c(l),l]).sort((l,h)=>l[0]-h[0])[0][1]}layout(){this.camera.fov=this.aspect.value<1?96:this.fov,this.camera.updateProjectionMatrix()}walk(e){const s=this.to===(this.from+2)%4,o=this.to===this.from;this.progress+=e*2.7/(s?6:o?O:3.6),this.progress>=1&&(this.progress-=1,this.cell=[this.cell[0]+U[this.to][0],this.cell[1]+U[this.to][1]],this.visits[this.cell[1]][this.cell[0]]++,this.from=this.to,this.to=this.choose(this.cell,this.from));const a=this.progress,[i,c]=U[this.from],[l,h]=U[this.to],n=(1-a)**2*-.5,r=a**2*.5,p=this.centre(this.cell[0])+(i*n+l*r)*O,u=this.centre(this.cell[1])+(c*n+h*r)*O;let d=(this.to-this.from+4)%4;d===3&&(d=-1);const m=(this.from+d*Te(0,1,a))*Math.PI/2;return{x:p,z:u,heading:m}}frame(e){var n;const s=this.clock.value,{x:o,z:a,heading:i}=this.walk(e),c=s*5.2;this.camera.position.set(o,Ye+Math.sin(c)*.045,a),this.camera.lookAt(o+Math.cos(i),Ye-.05+Math.sin(c)*.045+Math.sin(s*.37)*.04,a+Math.sin(i)),this.camera.rotateZ(Math.sin(c/2)*.006),this.lantern.position.set(o+Math.cos(i)*.6,2.2,a+Math.sin(i)*.6);for(const r of this.torches){const p=1+.14*Math.sin(s*11+r.phase)+.09*Math.sin(s*23.7+r.phase*3);r.flames.forEach((u,d)=>d%2?u.scale.set(.3,.52*p,1):u.scale.set(.85,1.3*p,1))}const l=this.torches.map(r=>({torch:r,d:r.at.distanceTo(this.camera.position)})).sort((r,p)=>r.d-p.d),h=Math.min(((n=l[je])==null?void 0:n.d)??22,22);this.lights.forEach((r,p)=>{const{torch:u,d}=l[p],m=1+.12*Math.sin(s*9+u.phase)+.08*Math.sin(s*17+u.phase);r.position.copy(u.at),r.intensity=26*m*(1-Te(h*.7,h,d))});for(const r of this.crystals){const p=Math.hypot(r.at.x-o,r.at.z-a),u=p<2.4?0:p>14?1:r.size;r.size+=(u-r.size)*(1-Math.exp(-e*7));for(const d of r.meshes)d.position.copy(r.at),d.position.y+=Math.sin(s*1.6+r.phase)*.14+(1-r.size)*1.2,d.rotation.set(s*.7,s*1.1+r.phase+(1-r.size)*6,0),d.scale.setScalar(Math.max(r.size,.001))}}}const Ts=new Ss,C=8,V=1,Cs=220,Pe=9,As=`
  vec3 paint(vec2 uv, vec2 p) {
    float t = uTime * 0.05;
    vec3 colour = mix(vec3(0.004, 0.004, 0.012), vec3(0.03, 0.022, 0.07), smoothstep(1.5, 0.0, length(p - vec2(0.0, 0.25))));
    colour += vec3(0.09, 0.03, 0.12) * exp(-length(p - vec2(-1.1 + 0.3 * sin(t), 0.5)) * 1.7);
    colour += vec3(0.015, 0.06, 0.12) * exp(-length(p - vec2(1.2, 0.3 + 0.3 * cos(t))) * 1.6);
    return colour;
  }`,_s=[[0,0],[.36,0],[.38,.04],[.37,.1],[.31,.13],[.31,.17],[.33,.2],[.29,.25],[.2,.33],[.145,.48],[.12,.68],[.115,.86],[.2,.9],[.205,.94],[.14,.97],[.165,1.02],[.17,1.05],[.135,1.08],[.16,1.18],[.235,1.32],[.2,1.33],[.15,1.28],[0,1.27]],F=f=>(f-(C-1)/2)*V;class zs extends X{constructor(){super(...arguments);g(this,"id","queens");g(this,"name","Queens 3D");g(this,"category","gl");g(this,"fov",32);g(this,"glow",{strength:.35,radius:.6,threshold:.9});g(this,"order",[]);g(this,"tried",[]);g(this,"placed",[]);g(this,"row",0);g(this,"steps",0);g(this,"wait",0);g(this,"solvedAt",-1);g(this,"queens",[]);g(this,"beams",[]);g(this,"lamps");g(this,"heat",[]);g(this,"spot")}build(){this.queens=[],this.beams=[],this.heat=Array.from({length:C*C},()=>new A(0,0,0)),this.addBackdrop(As),this.addStudio("#0c0c16",[{colour:"#ffffff",power:9,size:[6,2],at:[0,8,2]},{colour:"#fff1dc",power:6,size:[1,9],at:[-7,3,5]},{colour:"#dfe8ff",power:5,size:[1,9],at:[7,3,4]},{colour:"#b45cff",power:4,size:[4,5],at:[-8,2,-5]},{colour:"#2fb8ff",power:4,size:[4,5],at:[8,2,-5]}]),this.renderer.shadowMap.enabled=!0,this.renderer.shadowMap.type=Ht,this.spot=new Wt("#fff2de",260,40,.5,.7),this.spot.position.set(4,12,5),this.spot.castShadow=!0,this.spot.shadow.mapSize.set(1024,1024),this.spot.shadow.bias=-8e-4,this.scene.add(this.spot),this.buildBoard(),this.buildQueens(),this.buildDust(),this.reset()}buildBoard(){const e=new le(V*.965,.16,V*.965);for(const i of[!0,!1]){const c=H(512,512,r=>{r.fillStyle=i?"#0b0b13":"#6f6b80",r.fillRect(0,0,512,512);for(let p=0;p<26;p++){r.strokeStyle=`rgba(${i?"150,130,220":"255,250,255"},${M(.05,.28)})`,r.lineWidth=M(.6,3),r.beginPath();let[u,d]=[Math.random()*512,Math.random()*512];r.moveTo(u,d);for(let m=0;m<9;m++)r.lineTo(u+=M(-20,70),d+=M(-50,60));r.stroke()}}),l=new ne({map:c,roughness:.22,clearcoat:1,clearcoatRoughness:.03,transparent:!0,opacity:i?.7:.84,envMapIntensity:.55}),h=Array.from({length:C*C},(r,p)=>p).filter(r=>(r%C+Math.floor(r/C))%2===(i?1:0)),n=new J(e,l,h.length);h.forEach((r,p)=>n.setMatrixAt(p,new Be().makeRotationY(Math.floor(Math.random()*4)*Math.PI/2).setPosition(F(r%C),-.08,F(Math.floor(r/C))))),n.receiveShadow=!0,this.scene.add(n)}const s=new k({color:"#d9a441",metalness:1,roughness:.22}),o=C*V/2,a=new ne({color:"#0a0a12",roughness:.3,clearcoat:1,clearcoatRoughness:.1,envMapIntensity:.5});for(let i=0;i<4;i++){const c=new z(new le(C*V+.36,.26,.16),s);c.rotation.y=i*Math.PI/2,c.position.set(Math.sin(c.rotation.y)*(o+.1),-.1,Math.cos(c.rotation.y)*(o+.1));const l=new z(new le(C*V+.3,2.2,.1),a);l.rotation.y=c.rotation.y,l.position.set(c.position.x,-1.3,c.position.z),this.scene.add(c,l)}this.lamps=new J(new ee(V*.93,V*.93).rotateX(-Math.PI/2),new K({transparent:!0,blending:$,depthWrite:!1}),C*C),this.heat.forEach((i,c)=>{this.lamps.setMatrixAt(c,new Be().setPosition(F(c%C),.006,F(Math.floor(c/C)))),this.lamps.setColorAt(c,i)}),this.scene.add(this.lamps)}buildQueens(){const e=new rt(new Vt(_s.map(([o,a])=>new R(o,a))).getPoints(90),48),s=new ce(1,20,16);for(let o=0;o<C;o++){const a=new ne({metalness:1,roughness:.13,clearcoat:1,transparent:!0}),i=new L,c=new z(e,a),l=new z(s,a);l.scale.setScalar(.085),l.position.y=1.4,i.add(c,l);for(let r=0;r<9;r++){const p=new z(s,a);p.scale.setScalar(.042),p.position.set(Math.cos(r/9*Math.PI*2)*.222,1.345,Math.sin(r/9*Math.PI*2)*.222),i.add(p)}i.children.forEach(r=>r.castShadow=!0);const h=i.clone();h.children.forEach(r=>r.castShadow=!1),h.scale.y=-1,this.scene.add(i,h),this.queens.push({real:i,mirror:h,material:a,x:0,lift:1});const n=new z(new ye(.018,.018,1,8).rotateX(Math.PI/2),new K({color:new A("#ff2450").multiplyScalar(4),transparent:!0,blending:$,depthWrite:!1,toneMapped:!1}));n.visible=!1,this.scene.add(n),this.beams.push(n)}}buildDust(){const e=Array.from({length:Cs*3},(o,a)=>a%3===1?M(0,6):M(-7,7)),s=new he;s.setAttribute("position",new Z(e,3)),this.scene.add(new Ue(s,new et({map:Se(),color:"#8f86c8",size:.045,transparent:!0,opacity:.55,blending:$,depthWrite:!1})))}layout(){this.camera.userData.distance=15.2*Math.max(1,1.25/this.aspect.value)}reset(){this.order=Array.from({length:C},()=>Array.from({length:C},(e,s)=>s).sort(()=>Math.random()-.5)),this.tried=Array(C).fill(0),this.placed=[],this.row=this.steps=0,this.wait=.8,this.solvedAt=-1,this.queens.forEach((e,s)=>{e.x=F(this.order[s][0]),e.lift=1})}attackers(e,s){return this.placed.flatMap((o,a)=>o===s||Math.abs(o-s)===e-a?[a]:[])}step(){if(this.steps++,this.tried[this.row]>=C)return this.tried[this.row]=0,this.row--,this.placed.pop(),this.tried[this.row]++,.3;const e=this.order[this.row][this.tried[this.row]];return this.attackers(this.row,e).length?this.tried[this.row]++:(this.placed.push(e),this.row++,this.row===C&&(this.solvedAt=this.clock.value)),Math.max(.16,.62-this.steps*.008)}frame(e){const s=this.clock.value,o=this.solvedAt>=0,a=o?s-this.solvedAt:0;o?a>Pe&&this.reset():(this.wait-=e)<=0&&(this.wait=this.step());const i=!o&&this.row<C&&this.tried[this.row]<C?this.order[this.row][this.tried[this.row]]:-1,c=i>=0?this.attackers(this.row,i):[],l=1-Math.exp(-e*11),h=o?Q.smoothstep(a,Pe-1.6,Pe):0;this.queens.forEach((d,m)=>{const b=m<this.placed.length,v=m===this.row&&i>=0;b?d.x+=(F(this.placed[m])-d.x)*l:v&&(d.x+=(F(i)-d.x)*l);const w=b?0:v?.5:1.6;d.lift+=(w-d.lift)*(1-Math.exp(-e*8));const x=o?Math.max(0,Math.sin(a*3.2-m*.55))*.28*Math.min(1,a):0,S=d.lift+x+h*1.4,y=(b?1:v?.75:0)*(1-h);d.material.opacity+=(y-d.material.opacity)*l,d.material.color.lerp(new A(o?"#ffc94d":v?c.length?"#ff5d78":"#8fd0ff":"#dfe1ec"),l);for(const[_,P]of[[d.real,1],[d.mirror,-1]])_.visible=d.material.opacity>.02,_.position.set(d.x,S*P-(P<0?.02:0),F(m)),_.rotation.y=s*.3+m+(o?a*1.5:0)}),this.beams.forEach((d,m)=>{if(d.visible=m<c.length,!d.visible)return;const b=new T(this.queens[this.row].x,.62,F(this.row)),v=new T(this.queens[c[m]].x,.62,F(c[m]));d.position.lerpVectors(b,v,.5),d.lookAt(v),d.scale.z=b.distanceTo(v)});const n=new A;this.heat.forEach((d,m)=>{const[b,v]=[m%C,Math.floor(m/C)];if(n.setRGB(0,0,0),o){const w=Math.sin(Math.hypot(b-3.5,v-3.5)*1.5-a*3.4);n.set("#ffb52e").multiplyScalar(Math.max(0,w)**3*.75*(1-h))}else v===this.row&&b===i?n.set(c.length?"#ff2450":"#3aa0ff").multiplyScalar(.95):c.some(w=>v===w&&b===this.placed[w])?n.set("#ff2450").multiplyScalar(.6):v===this.row&&n.set("#2f6bff").multiplyScalar(.07);d.lerp(n,1-Math.exp(-e*9)),this.lamps.setColorAt(m,d)}),this.lamps.instanceColor.needsUpdate=!0;const r=s*.09,p=this.camera.userData.distance,u=.56+Math.sin(s*.13)*.1;this.camera.position.set(Math.sin(r)*Math.cos(u)*p,Math.sin(u)*p,Math.cos(r)*Math.cos(u)*p),this.camera.lookAt(0,-.25,0),this.spot.position.set(Math.sin(r+.7)*6,12,Math.cos(r+.7)*6)}}const Ps=new zs,Rs=-7,Re=90,qe=150,Es=70,ks="#0b5a74",Bs=`
  vec3 paint(vec2 uv, vec2 p) {
    vec3 colour = mix(vec3(0.002, 0.018, 0.045), vec3(0.01, 0.16, 0.26), smoothstep(0.0, 1.0, uv.y));
    // Sunbeams fan out from a point above the surface.
    vec2 q = p - vec2(-0.35, 2.3);
    float angle = q.x / -q.y;
    float beams = noise(vec2(angle * 7.0 + uTime * 0.09, uTime * 0.12)) * noise(vec2(angle * 17.0 - uTime * 0.13, uTime * 0.1 + 4.0));
    float reach = smoothstep(-0.9, 1.1, p.y) * exp(-angle * angle * 1.6);
    colour += vec3(0.2, 0.62, 0.7) * pow(beams, 1.3) * reach * 1.1;
    colour += vec3(0.25, 0.75, 0.8) * exp(-length(q * vec2(0.6, 1.0)) * 1.5) * 1.1;
    return colour;
  }`;function ve(f,t,e=""){return f.onBeforeCompile=s=>{s.uniforms.uTime=t,s.vertexShader=`uniform float uTime;
varying vec3 vWater;
varying float vUp;
${e?`attribute float aPhase;
`:""}${s.vertexShader}`.replace("#include <begin_vertex>",`#include <begin_vertex>
${e}`).replace("#include <project_vertex>",`#include <project_vertex>
         vec4 at = vec4(transformed, 1.0);
         #ifdef USE_INSTANCING
           at = instanceMatrix * at;
         #endif
         vWater = (modelMatrix * at).xyz;
         vUp = inverseTransformDirection(transformedNormal, viewMatrix).y;`),s.fragmentShader=`uniform float uTime;
varying vec3 vWater;
varying float vUp;
${nt}
${s.fragmentShader}`.replace("#include <opaque_fragment>",`vec2 c = vWater.xz * 0.62 + vWater.y * 0.25;
       float web = abs(noise(c + uTime * 0.35) - noise(c * 1.25 - uTime * 0.3 + 7.0));
       float caustic = pow(1.0 - web, 13.0);
       outgoingLight += diffuseColor.rgb * vec3(0.55, 1.0, 0.95) * caustic * smoothstep(-0.15, 0.9, vUp) * 1.25;
       #include <opaque_fragment>`)},f.customProgramCacheKey=()=>`submerged:${e}`,f}const Is=[{length:1,height:.46,width:.24,tail:.42,fin:.3,fins:"#ff7a14",body:(f,t,e)=>{const s=Math.min(...[.48,-.02,-.55].map(o=>Math.abs(e-o)));return s<.085?"#ffffff":s<.13?"#15100c":"#ff6a0a"}},{length:1.15,height:.62,width:.2,tail:.5,fin:.26,fins:"#ffd21c",body:(f,t,e)=>e<-.72?"#ffd21c":Math.abs(t-.3+e*e*.25)<.14&&e<.55?"#070b24":"#1450ff"},{length:.9,height:.8,width:.17,tail:.34,fin:.42,fins:"#fff2c0",body:(f,t,e)=>Math.abs(e-.58)<.08?"#16130c":e<-.55?"#fff6dc":t>.25?"#ffb400":"#ffe14a"},{length:1.05,height:.4,width:.19,tail:.6,fin:.36,fins:"#ff8ad0",body:(f,t,e)=>new A("#ff4f9a").lerp(new A("#8a4dff"),Q.clamp(.5-e*.6+t*.4,0,1))}],Us={length:1,height:.25,width:.12,tail:.32,fin:.12,fins:"#9fd8e8",body:(f,t)=>t>.25?"#2f7f9e":t>.05?"#8fe3ff":"#f2feff"};function Fs(f){const t=(n,r)=>{const p=n.index?n.toNonIndexed():n,u=p.attributes.position,d=new Float32Array(u.count*3);for(let m=0;m<u.count;m++)new A(r(u.getX(m),u.getY(m)/f.height,u.getZ(m)/f.length)).toArray(d,m*3);return p.setAttribute("color",new xe(d,3)),p.deleteAttribute("uv"),p},e=new ce(1,40,48).rotateX(Math.PI/2),s=e.attributes.position;for(let n=0;n<s.count;n++){const r=s.getZ(n),p=r<0?1-.42*r*r:1-.12*r;s.setXYZ(n,s.getX(n)*f.width*p,s.getY(n)*f.height*p,r*f.length)}e.computeVertexNormals();const o=n=>{const r=new ot;return r.moveTo(...n[0]),r.splineThru(n.slice(1).map(([p,u])=>new R(p,u))),new Qt(r,8).rotateY(-Math.PI/2)},{length:a,height:i,tail:c,fin:l}=f,h=[t(e,f.body),t(o([[-a*.86,.02],[-a-c*.7,c*.75],[-a-c,c*.85],[-a-c*.55,0],[-a-c,-c*.85],[-a-c*.7,-c*.75],[-a*.86,-.02]]),()=>f.fins),t(o([[a*.35,i*.82],[0,i+l*.75],[-a*.5,i*.6+l],[-a*.62,i*.5]]),()=>f.fins),t(o([[0,-i*.9],[-a*.35,-i*.75-l*.8],[-a*.6,-i*.5]]),()=>f.fins)];for(const n of[-1,1]){const r=o([[0,.03],[-a*.22,i*.16],[-a*.42,0],[-a*.3,-i*.2],[0,-.03]]).rotateZ(n*.5).rotateY(-n*.75).translate(n*f.width*.93,-i*.2,a*.2);h.push(t(r,()=>f.fins));const p=new ce(i*.17,14,12).translate(n*f.width*.66,i*.16,a*.68),u=new ce(i*.11,12,10).translate(n*(f.width*.66+i*.085),i*.16,a*.7);h.push(t(p,()=>"#f4f4ec"),t(u,()=>"#050505"))}return Ce(h)}const Ds=f=>`
  float back = clamp((${(f*.55).toFixed(2)} - position.z) / ${(f*2).toFixed(2)}, 0.0, 1.2);
  transformed.x += sin(position.z * ${(2.4/f).toFixed(2)} + uTime * 7.5 + aPhase) * back * back * ${(.5*f).toFixed(2)};`,Gs=`
  float up = position.y;
  vec2 lean = vec2(sin(uTime * 0.7 + aPhase + up * 2.6), cos(uTime * 0.55 + aPhase * 1.7 + up * 2.1));
  transformed.x += lean.x * up * up * 1.25 + sin(up * 26.0 + aPhase) * 0.12;
  transformed.z += lean.y * up * up * 1.0;`;class Ns extends X{constructor(){super(...arguments);g(this,"id","aquarium");g(this,"name","Aquarium 3D");g(this,"category","gl");g(this,"fov",46);g(this,"glow",{strength:.3,radius:.7,threshold:.8});g(this,"swimmers",[]);g(this,"ground",(e,s)=>Rs+Math.sin(e*.32+1)*Math.cos(s*.27)*.55+Math.sin(e*.11-s*.16)*.5);g(this,"pointScale",{value:1})}build(){this.swimmers=[],this.scene.fog=new at(ks,.03),this.addBackdrop(Bs);const e=new ke("#dffcff",2.1);e.position.set(-4,20,8),this.scene.add(e,new Fe("#7fe4ff","#3a4a52",1.5));const s=new ke("#8fd8ff",.7);s.position.set(2,1,20),this.scene.add(s),this.buildReef(),this.buildKelp();for(const a of Is)this.addFish(a,5,()=>({size:M(.75,1.25)}));const o={centre:new T(0,2.2,-7),reach:new T(15,2.2,6),speed:.17,phase:Math.random()*6};this.addFish(Us,Es,()=>({...o,size:M(.42,.56),offset:new T().randomDirection().multiply(new T(3.6,1.5,2.2)).multiplyScalar(Math.cbrt(Math.random()))})),this.buildBubbles()}addFish(e,s,o){const a=Fs(e),i=Float32Array.from({length:s},()=>Math.random()*6.28);a.setAttribute("aPhase",new Me(i,1));const c=ve(new k({vertexColors:!0,roughness:.42,metalness:.05,side:re}),this.clock,Ds(e.length)),l=new J(a,c,s);l.frustumCulled=!1,this.scene.add(l);for(let h=0;h<s;h++)this.swimmers.push({mesh:l,index:h,size:1,centre:new T(M(-5,5),M(-3.6,3.6),M(-6,3)),reach:new T(M(6,12),M(.5,1.6),M(1.5,5)),speed:M(.1,.2)*(Math.random()>.5?1:-1),phase:Math.random()*6.28,offset:new T,...o()})}buildReef(){const e=new ee(90,60,110,80).rotateX(-Math.PI/2),s=e.attributes.position;for(let n=0;n<s.count;n++)s.setY(n,this.ground(s.getX(n),s.getZ(n)-12)+Math.sin(s.getZ(n)*4+Math.sin(s.getX(n)*.7)*1.4)*.035);e.computeVertexNormals();const o=new z(e,ve(new k({color:"#cdb78a",roughness:1}),this.clock));o.position.z=-12,this.scene.add(o);const a=(n,r,p,u)=>{const d=new it(n,r);d.deleteAttribute("normal"),d.deleteAttribute("uv");const m=gs(d),b=m.attributes.position,v=new T,[w,x,S]=[Math.random()*9,Math.random()*9,Math.random()*9];for(let y=0;y<b.count;y++){v.fromBufferAttribute(b,y).normalize();const _=Math.sin(v.x*u+w)*Math.sin(v.y*u+x)*Math.sin(v.z*u+S);v.multiplyScalar(n*(1+_*p)),b.setXYZ(y,v.x,v.y*.8,v.z)}return m.computeVertexNormals(),m},i=(n,r=.75)=>ve(new k({color:n,roughness:r}),this.clock),c=i("#56616b",1),l=["#ff5d73","#ff9e3d","#c05cff","#ff6fc4","#2fd6b4","#ffd84f"].map(n=>i(n)),h=(n,r,p,u,d)=>{const m=new z(n,r);return m.position.set(p,u,d),m.rotation.y=Math.random()*6.28,this.scene.add(m),m};for(const[n,r,p]of[[-8.5,-3,1.25],[9,-5,1.5],[1.5,-13,1.1],[-15,-12,1.8],[16,-14,1.7]]){for(let u=0;u<4;u++){const[d,m]=[n+M(-2,2)*p,r+M(-1.4,1.4)*p];h(a(M(.9,1.9)*p,5,.3,3.2),c,d,this.ground(d,m)+.4*p,m)}for(let u=0;u<9;u++){const[d,m]=[n+M(-3,3)*p,r+M(-.6,2.4)*p],b=this.ground(d,m),v=lt(l);if(u%3===0)h(a(M(.45,.85)*p,14,.09,17),v,d,b+.45*p,m);else if(u%3===1){const w=Array.from({length:7},()=>{const x=M(.7,2)*p,S=[[.1,0],[.15,x*.5],[.21,x],[.17,x+.03],[.1,x*.8]].map(([y,_])=>new R(y*p,_));return new rt(S,14).rotateZ(M(-.25,.25)).rotateX(M(-.2,.2)).translate(M(-.45,.45)*p,0,M(-.35,.35)*p)});h(Ce(w),v,d,b,m).material.side=re}else{const w=[],x=(S,y,_,P,I)=>{const G=S.clone().addScaledVector(y,_),W=new Je(P,_,3,7).translate(0,_/2,0);if(W.applyQuaternion(new $t().setFromUnitVectors(new T(0,1,0),y)),w.push(W.translate(S.x,S.y,S.z)),I)for(let fe=0;fe<3;fe++)x(G,y.clone().add(new T(M(-.8,.8),M(0,.5),M(-.8,.8))).normalize(),_*.72,P*.75,I-1)};x(new T,new T(0,1,0),.6*p,.11*p,3),h(Ce(w),v,d,b,m)}}}}buildKelp(){const e=new ee(.55,1,2,40).translate(0,.5,0),s=e.attributes.position;for(let i=0;i<s.count;i++)s.setX(i,s.getX(i)*Math.sin(Math.min(1,(1-s.getY(i))*3+.05)*1.57)*(.8+.2*Math.sin(s.getY(i)*40)));e.setAttribute("aPhase",new Me(Float32Array.from({length:Re},()=>Math.random()*6.28),1));const o=new J(e,ve(new k({color:"#ffffff",roughness:.6,side:re}),this.clock,Gs),Re),a=new He;for(let i=0;i<Re;i++){const c=i%6,[l,h]=[[-12,-5],[12.5,-7],[-6,-14],[7,-15],[-19,-13],[20,-14]][c],n=l+M(-2,2),r=h+M(-1.8,1.8);a.position.set(n,this.ground(n,r)-.1,r),a.rotation.y=M(-.9,.9),a.scale.set(M(.8,1.5),M(6,13),1),a.updateMatrix(),o.setMatrixAt(i,a.matrix),o.setColorAt(i,new A().setHSL(M(.24,.4),.65,M(.2,.34)))}o.frustumCulled=!1,this.scene.add(o)}buildBubbles(){const e=H(96,96,l=>{const h=l.createRadialGradient(48,48,24,48,48,45);h.addColorStop(0,"rgba(190,240,255,0.05)"),h.addColorStop(.8,"rgba(200,245,255,0.5)"),h.addColorStop(1,"rgba(200,245,255,0)"),l.fillStyle=h,l.fillRect(0,0,96,96),l.fillStyle="rgba(255,255,255,0.95)",l.beginPath(),l.ellipse(33,31,8,5,-.7,0,7),l.fill()}),s=[[-6.5,-2],[7.5,-3],[2,-9],[-13,-9]],o=[];for(let l=0;l<qe;l++){const[h,n]=s[l%s.length];o.push(h+M(-.25,.25),this.ground(h,n)+.8,n+M(-.25,.25))}const a=new he;a.setAttribute("position",new Z(o,3)),a.setAttribute("aPhase",new Z(Array.from({length:qe},()=>Math.random()),1));const i=new D({uniforms:{uTime:this.clock,uMap:{value:e},uScale:this.pointScale},vertexShader:`
        attribute float aPhase;
        uniform float uTime, uScale;
        varying float vFade;
        void main() {
          // Bursts: each vent breathes, so bubbles come in strings.
          float age = fract(uTime * (0.055 + aPhase * 0.02) + aPhase * 7.0);
          vec3 at = position;
          at.y += age * 17.0;
          at.x += sin(uTime * 1.7 + aPhase * 40.0 + age * 14.0) * (0.12 + age * 0.75);
          at.z += cos(uTime * 1.3 + aPhase * 60.0) * age * 0.7;
          vFade = smoothstep(0.0, 0.05, age) * smoothstep(1.0, 0.8, age);
          vec4 view = modelViewMatrix * vec4(at, 1.0);
          gl_Position = projectionMatrix * view;
          gl_PointSize = uScale * (0.1 + 0.3 * fract(aPhase * 13.7) * (0.5 + age)) / -view.z;
        }`,fragmentShader:`
        uniform sampler2D uMap;
        varying float vFade;
        void main() { gl_FragColor = texture2D(uMap, gl_PointCoord) * vec4(1.0, 1.0, 1.0, vFade * 0.85); }`,transparent:!0,depthWrite:!1}),c=new Ue(a,i);c.frustumCulled=!1,this.scene.add(c)}layout(){this.pointScale.value=this.renderer.domElement.height/Math.tan(Q.degToRad(this.fov/2))/2}frame(){const e=this.clock.value,s=new He,o=new T,a=(i,c,l)=>{const h=c*i.speed+i.phase;return l.set(i.centre.x+Math.sin(h)*i.reach.x,i.centre.y+Math.sin(h*2.3+i.phase)*i.reach.y,i.centre.z+Math.cos(h)*i.reach.z).add(i.offset)};for(const i of this.swimmers)a(i,e,s.position),a(i,e+.15,o),s.position.y+=Math.sin(e*.9+i.index)*.12,o.y+=Math.sin((e+.15)*.9+i.index)*.12,s.lookAt(o),s.scale.setScalar(i.size),s.updateMatrix(),i.mesh.setMatrixAt(i.index,s.matrix),i.mesh.instanceMatrix.needsUpdate=!0;this.camera.position.set(Math.sin(e*.06)*2.6,-.4+Math.sin(e*.09)*.7,17),this.camera.lookAt(Math.sin(e*.045)*1.2,-.9,-4)}}const Os=new Ns,Ie=[is,ct,us,ms,xs,Ts,Ps,Os];function Ls(f){return Ie.find(t=>t.id===f)}function Vs(){return Ie[Math.floor(Math.random()*Ie.length)]}function $s(f){const t=Ls(f)??ct;return new t.constructor}export{$s as createHack,Ls as getHackById,Vs as getRandomHack,Ie as screensaverHacks};
//# sourceMappingURL=index-Bfi9dQpe.js.map
