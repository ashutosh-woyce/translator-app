#import <VozPuenteSpec/VozPuenteSpec.h>
#import "SwiftBridge.h"

@interface VozPlaybackModule : NativePlaybackSpecBase <NativePlaybackSpec>
@end

@implementation VozPlaybackModule {
  PlaybackEngine *_engine;
}

+ (NSString *)moduleName { return @"VozPlayback"; }
+ (BOOL)requiresMainQueueSetup { return NO; }

- (instancetype)init {
  if (self = [super init]) { _engine = [PlaybackEngine new]; }
  return self;
}

- (void)invalidate {
  [_engine stop:^{}];
}

- (void)installedLocales:(RCTPromiseResolveBlock)resolve reject:(RCTPromiseRejectBlock)reject {
  resolve([_engine installedLocales]);
}

- (void)speak:(NSString *)text
       locale:(NSString *)locale
         rate:(double)rate
      resolve:(RCTPromiseResolveBlock)resolve
       reject:(RCTPromiseRejectBlock)reject {
  [_engine speak:text locale:locale rate:rate done:^(NSString *result, NSString *code) {
    if (code != nil) { reject(code, code, nil); } else { resolve(result); }
  }];
}

- (void)stop:(RCTPromiseResolveBlock)resolve reject:(RCTPromiseRejectBlock)reject {
  [_engine stop:^{ resolve(nil); }];
}

- (void)openVoiceInstaller:(RCTPromiseResolveBlock)resolve reject:(RCTPromiseRejectBlock)reject {
  resolve(@NO);
}

- (std::shared_ptr<facebook::react::TurboModule>)getTurboModule:
    (const facebook::react::ObjCTurboModule::InitParams &)params {
  return std::make_shared<facebook::react::NativePlaybackSpecJSI>(params);
}

@end
