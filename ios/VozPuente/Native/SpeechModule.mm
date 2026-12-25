#import <VozPuenteSpec/VozPuenteSpec.h>
#import "SwiftBridge.h"

@interface VozSpeechModule : NativeSpeechSpecBase <NativeSpeechSpec>
@end

@implementation VozSpeechModule {
  SpeechEngine *_engine;
}

+ (NSString *)moduleName { return @"VozSpeech"; }
+ (BOOL)requiresMainQueueSetup { return NO; }

- (instancetype)init {
  if (self = [super init]) {
    _engine = [SpeechEngine new];
    __weak VozSpeechModule *weakSelf = self;
    _engine.onEvent = ^(NSString *type, NSString *sessionId, NSString *text, double level, NSString *code) {
      VozSpeechModule *module = weakSelf;
      if (module != nil && module->_eventEmitterCallback) {
        [module emitOnSpeechEvent:@{
          @"type" : type, @"sessionId" : sessionId, @"text" : text, @"level" : @(level), @"code" : code
        }];
      }
    };
  }
  return self;
}

- (void)invalidate {
  [_engine cancel:^{}];
}

- (void)permission:(RCTPromiseResolveBlock)resolve reject:(RCTPromiseRejectBlock)reject {
  resolve([_engine permission]);
}

- (void)requestPermission:(RCTPromiseResolveBlock)resolve reject:(RCTPromiseRejectBlock)reject {
  [_engine requestPermission:^(NSString *result) { resolve(result); }];
}

- (void)status:(NSString *)locale resolve:(RCTPromiseResolveBlock)resolve reject:(RCTPromiseRejectBlock)reject {
  resolve([_engine status:locale]);
}

- (void)download:(NSString *)locale resolve:(RCTPromiseResolveBlock)resolve reject:(RCTPromiseRejectBlock)reject {
  // iOS 18 has no API for this. The app shows the iPhone settings steps instead.
  reject(@"speech_language_missing", @"Speech languages are added in iPhone settings", nil);
}

- (void)start:(NSString *)sessionId
       locale:(NSString *)locale
      resolve:(RCTPromiseResolveBlock)resolve
       reject:(RCTPromiseRejectBlock)reject {
  [_engine start:sessionId locale:locale done:^(NSString *code) {
    if (code != nil) { reject(code, code, nil); } else { resolve(nil); }
  }];
}

- (void)stop:(RCTPromiseResolveBlock)resolve reject:(RCTPromiseRejectBlock)reject {
  [_engine stop];
  resolve(nil);
}

- (void)cancel:(RCTPromiseResolveBlock)resolve reject:(RCTPromiseRejectBlock)reject {
  [_engine cancel:^{ resolve(nil); }];
}

- (void)setKeepAwake:(BOOL)on resolve:(RCTPromiseResolveBlock)resolve reject:(RCTPromiseRejectBlock)reject {
  [_engine setKeepAwake:on];
  resolve(nil);
}

- (std::shared_ptr<facebook::react::TurboModule>)getTurboModule:
    (const facebook::react::ObjCTurboModule::InitParams &)params {
  return std::make_shared<facebook::react::NativeSpeechSpecJSI>(params);
}

@end
